# G119 — README Yenileme Uygulama Planı

> **For agentic workers:** Bu plan CLAUDE.md "Orkestrasyon" bölümüne göre yürütülür: Fable kart yazar ve kapıları
> koşar, belge yazımı yalnız `fable-opus-sonnet` iş akışındaki Sonnet'lerde yapılır (`Workflow({scriptPath:
> "<depo kökü>/.claude/workflows/fable-opus-sonnet.js", args})`). Adımlar `- [ ]` ile izlenir.

**Goal:** Kök `README.md`yi GitHub README ölçütlerini karşılayan, ürünü amaç / kullanım alanı / özellik / rol /
veri koruma yönleriyle sade biçimde tanıtan Türkçe belgeye çevirmek; aynı yapıda `README.en.md`, tescilli
`LICENSE` ve GitHub depo bilgilerini (açıklama, ana sayfa, konu etiketleri) eklemek.

**Architecture:** İki `fable-opus-sonnet` koşusu — Koşu 1: `README.md` (tüm gövde tek Edit) + `LICENSE`
(yeni); Koşu 2: `README.en.md` (yeni, kabul edilmiş Türkçe metnin birebir yapısal karşılığı) + `README.md`'ye
tek satırlık dil geçişi. Fable: tasarım + plan + `baglanti-tara.js` aracı (Görev 0), `gh repo edit`, §19
kaydı, hafıza, commit'ler (Görev 3). Kabul ölçütleri üç araç ve grep'lerle ölçülür.

**Tech Stack:** GitHub Flavored Markdown (mermaid, `> [!NOTE]` / `> [!IMPORTANT]` kutuları, HTML `img`),
shields.io sabit rozetler, Node araçları (`.claude/araclar/baglanti-tara.js`, `tablo-tara.js`,
`satir-atif-tara.js`), vitest bekçisi `tests/satir-atif-bekcisi.test.ts`, gh CLI.

**Spec:** `docs/superpowers/specs/2026-10-29-g119-readme-yenileme-design.md` (K-G119-1…4 onaylı, D-G119-1…13).

## Global Constraints

- Kararlar: K-G119-1 (b) Türkçe + İngilizce · K-G119-2 (a) afiş + mermaid, ekran görüntüsü YOK · K-G119-3 (a)
  "temel ilkeleri gözetilerek tasarlanmıştır" + ilke tablosu + hukuki tavsiye değildir kutusu · K-G119-4 GitHub
  depo bilgileri + LICENSE; "Geliştirme yöntemi" bölümü ve `SECURITY.md` YOK. **ONAYLANDI 2026-10-29 (AskUserQuestion).**
- 17 H2 metni ve 9 H3 metni spec §4.2'de SABİT, sıra sabit; içindekiler yalnız H2'lere 16 bağlantı; H2'de büyük
  "İ" yok (D-G119-4). Üst blok spec §4.1 birebir; sabit tablolar §4.4, şemalar §4.5, komut bloğu §4.6 birebir
  (yalnız yazım hatası düzeltilebilir).
- Yasak: fiyat (₺ / TL) · SMS / WhatsApp · "uyumludur" / "tam uyumlu" / "sertifikalı" · POSITIONING yasak
  ifadeleri ("MEB onaylı", "MEB entegreli", "e-Okul ile entegre", "banka seviyesi", "askerî düzey", "resmî kayıt
  sistemi", "otomatik MEB bildirimi") · Claude / Fable / Opus / Sonnet anlatımı (`CLAUDE.md` dosya adı bağlantı
  olarak serbest) · satır numaralı atıf (G107) · mutlak depo içi bağlantı · destek e-posta adresi · ekran
  görüntüsü · kapsam dışı dosya.
- Dosya kuralı (D-G119-13): mevcut `README.md` Edit ile (önce Read; `old_string` dosyanın TAMAMI, tek Edit);
  yeni dosyalar (`LICENSE`, `README.en.md`) Write ile LF. Taslak scratchpad'de serbest.
- Sonnet `npm run build` / `npm run lint` koşmaz (belge işi); kanıt yalnız araçlar, grep'ler ve
  `npx vitest run tests/satir-atif-bekcisi.test.ts`. Kanıt komutları birebir (`; echo`, `|| true`, `| cut` eklenmez).
- Taban ölçümler (2026-10-29, mevcut README, Git Bash depo kökü): H2 4 · H3 0 · `](#` 0 · shields 0 · mermaid 0 ·
  og-image 0 · tablo satırı (`^|`) 13 · 52 satır, 52'si CRLF · yasak ifade 0 · fiyat 0 · ajan anması 1 ("Opus → Sonnet
  görev kartları" satırı; yeni Tablo D'de yok) · SMS 0 · "Ekim 2026" 0 · uyum ifadesi 0 · bağlantı 3 göreli / 0 kırık ·
  satır-atıf belgeler `isaretsiz 0` (kök grubu toplam 95) · `LICENSE` ve `README.en.md` YOK.

## Review Focus

1. GitHub çıpa kimliği uyuşmazlığı (Türkçe başlıklar, "İ" dönüşümü) → Görev 1 K3 + K7, Görev 2 E6 + E7.
2. Olgu kayması — README'nin teknik-mimari ile çelişmesi (SMS kanalı, MEB bütünleşmesi, fiyat, var olmayan özellik)
   → Görev 1 K10–K14, K20–K22 + denetçinin 10 olgu kontrolü (K30); Görev 2 E15 + E19.
3. CRLF / tüm gövde Edit kazası (karışık satır sonu, yarım gövde) → Görev 1 K24 + K26; Görev 2 E12 + E16.
4. İngilizce sürümün yapısal sapması (eksik tablo satırı, farklı bağlantı) → Görev 2 E1–E5, E9, E10, E20.
5. Hukuki aşırı iddia → Görev 1 K14, K21–K23; Görev 2 E15.

---

## Görev 0 — Fable: tasarım, plan, bağlantı tarayıcı aracı (bu oturum, Koşu 1'den önce)

**Files:** Create `docs/superpowers/specs/2026-10-29-g119-readme-yenileme-design.md`, Create
`docs/superpowers/plans/2026-10-29-g119-readme-yenileme.md`, Create `.claude/araclar/baglanti-tara.js`.

- [x] **Adım 1:** `baglanti-tara.js` yazıldı; sınama: mevcut `README.md` 3 göreli / 0 kırık; sahte dosyada 3 kırık
  (çıpa yok · dosya yok · hedef dosyada çıpa yok) 3 / 3 yakalandı, `#öne-çıkanlar` ve `README.md#yapı` doğru çözüldü.
- [x] **Adım 2:** `node .claude/araclar/tablo-tara.js docs/superpowers/specs/2026-10-29-g119-readme-yenileme-design.md`
  → çıkış 0; aynı komut plan dosyası için → çıkış 0; `node .claude/araclar/satir-atif-tara.js --belgeler --ozet` →
  `"isaretsiz":0`.
- [x] **Adım 3 — Commit C0 (`2b9a5a4e`):** `git add` üç dosya → `docs(g119): README yenileme — tasarım + plan + bağlantı tarayıcı
  aracı` (Türkçe gövde, trailer).

---

## Koşu 1 — Görev 1: `README.md` yeniden yazımı + `LICENSE`

Çağrı: `Workflow({scriptPath: "<depo kökü>/.claude/workflows/fable-opus-sonnet.js", args: {gorev: "G119 Koşu 1",
plan: <aşağıdaki kart metni>, kabul: [K1…K30], kapsam: ["README.md", "LICENSE"], yasaklar}})`. Bölme Opus'u
`README.md` ve `LICENSE`ı ayrı sahiplere verebilir (iki dosya, bağımlılık yok).

**Files:** Modify `README.md` (tüm gövde), Create `LICENSE`.

**Interfaces:**
- Consumes: spec §4.1 üst blok, §4.2 başlıklar, §4.3 zorunlu içerik ve kaynaklar, §4.4 tablolar, §4.5 şemalar,
  §4.6 komut bloğu, §4.7 üslup, §6 LICENSE metni; kaynak dosyalar spec §2.4.
- Produces: Koşu 2'nin çevireceği kabul edilmiş `README.md`; `LICENSE` (README "Lisans" bölümü `[LICENSE](LICENSE)`
  bağlantısıyla gösterir).

### Kart metni (Sonnet'e `plan` olarak gider)

- [ ] **Adım 1 — Oku:** `docs/superpowers/specs/2026-10-29-g119-readme-yenileme-design.md` §3.2 (D-G119-13), §4
  (tamamı), §6; mevcut `README.md`; spec §2.4'teki kaynaklar — `teknik-mimari.md` §5.1–5.3, §6.1–6.2, §11.1, §15.1,
  §16 (bölüm başlangıcı `grep -n '^### 5.1 \|^### 6.1 \|^### 11.1 \|^### 15.1 \|^## 16\. ' teknik-mimari.md` ile
  bulunur, `sed -n` ile okunur), `apps/web/src/components/layout/nav-items.ts`, `packages/shared/src/permissions.ts`,
  `apps/web/src/features/parent-portal/rotalar.ts`, `apps/web/src/routes/portal/teacher.tsx` (sekme listesi),
  `apps/web/src/features/platform-admin/messages.ts` (`nav`), `apps/web/.env.example`, `legal/README.md`,
  `.github/workflows/saas-ci.yml`, `saas-deploy.yml`, `supabase/functions/help-center/icerik/konular-yonetici.ts`
  (sade dil örneği).
- [ ] **Adım 2 — Taslak:** README gövdesini scratchpad'de yaz: spec §4.1 üst blok birebir → `## Bölümler` (16 bağlantı,
  spec §4.2 kimlikleri) → 16 bölüm spec §4.3 zorunlu içeriğiyle, sabit tablolar / şemalar / komut bloğu birebir.
  Dil geçiş satırı YAZILMAZ (Koşu 2). Üslup spec §4.7.
- [ ] **Adım 3 — README.md:** Read → TEK Edit: `old_string` = mevcut dosyanın tamamı, `new_string` = yeni gövde.
- [ ] **Adım 4 — LICENSE:** spec §6 metnini birebir Write (LF, uzantısız, depo kökü).
- [ ] **Adım 5 — Kanıt:** aşağıdaki K1–K29 komutlarını birebir koş, her birini rapora `kanitlar` olarak yaz.

### Kabul ölçütleri (Git Bash, depo kökü; taban değerleri Global Constraints'te)

- [ ] **K1** `grep -c '^## ' README.md` → **17**
- [ ] **K2** `grep -c '^### ' README.md` → **9**
- [ ] **K3** `grep -c '^## .*İ' README.md` → **0**
- [ ] **K4** `grep -c '](#' README.md` → **16**
- [ ] **K5** `grep -c -x -F -e '## Bölümler' -e '## Nedir ve kimin için' -e '## Öne çıkanlar' -e '## Nasıl çalışır' -e '## Özellikler' -e '## Roller ve yetkiler' -e '## Veri güvenliği, KVKK ve GDPR' -e '## Mimari ve teknoloji' -e '## Abonelik ve paketler' -e '## Kurulum ve geliştirme' -e '## Depo yapısı' -e '## Dağıtım ve dallar' -e '## Yol haritası ve durum' -e '## Destek ve güvenlik bildirimi' -e '## Katkı ve çalışma kuralları' -e '## Lisans' -e '## Geçmiş' README.md` → **17**
- [ ] **K6** `grep -c -x -F -e '### Öğrenci Takibi' -e '### İletişim' -e '### Muhasebe' -e '### Personel ve Servis' -e '### Yönetim' -e '### Veli Portalı' -e '### Öğretmen Odası' -e '### Platform Yönetimi' -e '### Her ekranda ortak' README.md` → **9**
- [ ] **K7** `node .claude/araclar/baglanti-tara.js README.md` → çıkış **0**, çıktıda "Kırık bağlantı yok.", "çıpa 16", göreli ≥ 5
- [ ] **K8** `node .claude/araclar/tablo-tara.js README.md` → çıkış **0**; her iki blokta "FAZLA hücre" 0 ve "kod aralığında kaçışsız çizgi" 0; ilk satırda tablo ≥ 7
- [ ] **K9** `node .claude/araclar/satir-atif-tara.js --belgeler --ozet` → `"isaretsiz":0`
- [ ] **K10** `grep -c -i -E 'meb onaylı|meb entegreli|e-okul ile entegre|e-okul senkron|banka seviyesi|askerî düzey|askeri düzey|otomatik meb bildirimi|resmî kayıt sistemi' README.md` → **0**
- [ ] **K11** `grep -c -E '₺|[0-9] ?TL\b' README.md` → **0**
- [ ] **K12** `grep -c -i -P '(?<!\.)claude(?!\.md)|fable|opus|sonnet' README.md` → **0** (taban: eski README 1; Tablo D'nin `.claude` satırı geriye bakışla dışarıda kalır — Koşu 1 denetim bulgusu)
- [ ] **K13** `grep -c -i -E 'sms|whatsapp' README.md` → **0**
- [ ] **K14** `grep -c -i -E 'uyumludur|tam uyumlu|sertifikal' README.md` → **0**
- [ ] **K15** `grep -c 'img.shields.io' README.md` → **5**
- [ ] **K16** `grep -c '^```mermaid' README.md` → **2**
- [ ] **K17** `grep -c 'og-image.png' README.md` → **1**
- [ ] **K18** `grep -c 'Ekim 2026' README.md` → **≥ 1**
- [ ] **K19** `grep -c 'README.en.md' README.md` → **0**
- [ ] **K20** `grep -c -F 'Anaokulları için kayıt, kura, yoklama, aidat ve veli iletişimini tek panelde toplayan okul yönetim sistemi.' README.md` → **1**
- [ ] **K21** `grep -c -F 'temel ilkeleri gözetilerek tasarlanmıştır' README.md` → **1**
- [ ] **K22** `grep -c -F 'Bu bölüm hukuki tavsiye değildir.' README.md` → **1**
- [ ] **K23** `grep -c '^> \[!NOTE\]' README.md` → **1** · `grep -c '^> \[!IMPORTANT\]' README.md` → **1**
- [ ] **K24** `echo "$(tr -cd '\r' < README.md | wc -c) $(wc -l < README.md)"` → ilk sayı **0** ya da ikinci sayıya **eşit** (karışık satır sonu yok; Git Bash `grep` CR'yi ayırt etmez — Koşu 1 denetim bulgusu)
- [ ] **K25** `wc -l README.md` → **260–380**
- [ ] **K26** `git --no-optional-locks status --porcelain` → yalnız ` M README.md` ve `?? LICENSE`; `git diff --name-only` → yalnız `README.md`
- [ ] **K27** `grep -c -F 'Tüm hakları saklıdır.' LICENSE` → **1** · `grep -c -F 'All rights reserved.' LICENSE` → **1** · `grep -c -F 'Ömer Koçak' LICENSE` → **2** · `tr -cd '\r' < LICENSE | wc -c` → **0** · `wc -l < LICENSE` → **27 ± 3**
- [ ] **K28** `cd apps/web && npx vitest run tests/satir-atif-bekcisi.test.ts` → tüm testler geçer
- [ ] **K29** Sabit tablo sondaları: `grep -c -F '| İşlem | Kurucu | Yönetici | Öğretmen | Muhasebe | Veli |' README.md` → **1** · `grep -c -F '| İşlem ve erişim kayıtları | ✅ | — | — | — | — |' README.md` → **1** · `grep -c -F '| Platform yöneticisi (bayrak, rol değil) |' README.md` → **1** · `grep -c -E '^\| (Hukuka uygunluk|Açık rıza|Amaçla sınırlılık|Saklama süresinin|İlgili kişinin|Bütünlük ve gizlilik|Hesap verebilirlik|Veri ihlali|Veri yeri|Roller) ' README.md` → **10** · `grep -c -E '^\| (Deneme|Başlangıç|Standart|Gelişmiş|Pro|Kurumsal) \|' README.md` → **6**
- [ ] **K30 (denetçi, okuyarak):** spec §4.3'teki her bölümün zorunlu içeriği var; sabit tablolar (R1, R2, K, P, T, D, E), iki şema ve komut bloğu spec ile birebir (yazım düzeltmesi dışında fark yok — denetçi spec'ten scratchpad'e kopyalayıp `diff` koşar); 10 olgu kontrolü (ör. 12 veli sayfası, 7 Öğretmen Odası sekmesi, 11 platform menü öğesi, deneme 30 gün / 30 öğrenci / 5 personel, kamu kura sayfası 12 ay, destek oturumu 2 saat, Yardım Merkezi 20 / 10 günlük hak, giriş yükü bütçesi 296 KB, Supabase CLI pini 2.122.0, Node 24) spec §2.4 kaynaklarıyla doğru; teknik terimler ilk geçişte açıklanmış; her özellik maddesi ≤ 2 cümle; bölüm sırası spec §4.2.

### Yasaklar (Koşu 1 `yasaklar`)

Kapsam dışı dosya · `README.en.md` oluşturma · dil geçiş satırı · ekran görüntüsü / yeni görsel dosya · fiyat ·
SMS / WhatsApp · "uyumludur" türü kesin uyum iddiası · POSITIONING yasak ifadeleri · Claude / Fable / Opus / Sonnet
anlatımı · satır numaralı atıf · H2 metinlerini değiştirme · H2'de "İ" · mutlak depo içi bağlantı · destek e-posta
adresi · `npm run build` / `npm run lint` / e2e · yeni npm paketi · LICENSE hak sahibi adını değiştirme.

---

## Koşu 1b — Görev 1 düzeltme koşusu: `README.md` 7 satır (Koşu 1 denetim bulguları)

Çağrı: `Workflow({scriptPath: "<depo kökü>/.claude/workflows/fable-opus-sonnet.js", args: {gorev: "G119 Koşu 1b",
plan: <kart metni>, kabul: [F1…F12 + K1…K29 (düzeltilmiş K12 / K24)], kapsam: ["README.md"], yasaklar}})`. Çalışma
ağacındaki `README.md` Koşu 1 çıktısıdır (365 satır CRLF, commit edilmemiş); anlık kopyası Fable'ın scratchpad'inde
(`C:/Users/omrko/AppData/Local/Temp/claude/e--Proje-Kay-t/4ee78eb5-1a9b-4c88-bf70-52bff8f13b41/scratchpad/g119-readme-kosu1.md`), F1 bu kopyayla fark ölçer. `LICENSE` bu koşuda değişmez (spec §6 ile birebir; K27 tuttu).

**Files:** Modify `README.md` (7 satır: 4 sabit tablo satırı + 3 düzyazı satırı).

### Kart metni

- [ ] **Adım 1 — Oku:** spec §3.2 (D-G119-13, D-G119-14), §4.3 (Öğrenci Takibi · Platform Yönetimi · Destek ve güvenlik
  bildirimi satırları), §4.4 Tablo R1 / R2 / K, §4.7; `README.md` tamamı; kaynaklar: `packages/shared/src/permissions.ts`
  (`health.manage`), `packages/shared/src/children-import-sabitler.ts` (`IMPORT_DOSYA_SATIR_TAVAN`, `IMPORT_SATIR_TAVAN`),
  `teknik-mimari.md` §5.4 ilk beş madde (`grep -n '^### 5\.4 ' teknik-mimari.md`, ardından `sed -n`) ve §11.1 #38 satırı
  (`grep -n '^| 38 ' teknik-mimari.md`).
- [ ] **Adım 2 — Değişiklikler D1–D7 (başka satır değişmez):**
  - D1 Tablo R1 `teacher` satırı → spec §4.4 R1'in yeni satırı birebir ("sağlık notları (okuma)" → "sağlık notları").
  - D2 Tablo R1 "Platform yöneticisi (bayrak, rol değil)" satırı → spec'in yeni satırı birebir.
  - D3 Tablo R2 "Sağlık ve özel durum notları" satırı → Öğretmen hücresi "kendi sınıfı".
  - D4 Tablo K "Hesap verebilirlik" satırı → spec'in yeni satırı birebir.
  - D5 "### Öğrenci Takibi" › "**Öğrenciler:**" maddesinin ikinci cümlesi → "Excel ya da CSV ile toplu içe aktarma dosya
    başına 2000 satıra kadar çalışır." (madde iki cümle kalır).
  - D6 "### Platform Yönetimi" › "**Destek oturumu:**" maddesi (en çok iki cümle, tek satır) yedi olguyu taşır: platform
    yöneticisi gerekçe yazarak açar · en fazla 2 saat · varsayılan olarak salt okunur · yazma için okul yöneticisinin onayı ·
    kayıt altında · şerit yalnız destek veren çalışanın ekranında · okul açık oturumu Ayarlar › Destek sayfasında görür ve
    istediği an sonlandırır. Kimin gördüğünü söylemeyen "kırmızı şeritle görünür" ifadesi kalmaz.
  - D7 "## Destek ve güvenlik bildirimi" › "**Destek oturumu:**" maddesi (en çok iki cümle, tek satır): "okulun ekranında
    kırmızı şerit" kaldırılır; aynı yedi olgu.
  - Lisans bölümü DEĞİŞMEZ (spec §4.3 "en çok üç kısa cümle" olarak düzeltildi).
- [ ] **Adım 3 — Sabit satırlar spec'ten:** `S=docs/superpowers/specs/2026-10-29-g119-readme-yenileme-design.md; sed -n
  '/^\*\*Tablo R1 /,/^\*\*Tablo R2 /p' $S | grep '^|'` (8 satır) ve `sed -n '/^\*\*Tablo K /,/^\*\*Tablo P /p' $S | grep '^|'`
  (12 satır); README'ye girecek dört satır bu çıktılardan kopyalanır, elle yazılmaz.
- [ ] **Adım 4 — README.md:** Read → TEK Edit (`old_string` = dosyanın TAMAMI, `new_string` = yalnız D1–D7 satırları değişmiş
  gövde; D-G119-13).
- [ ] **Adım 5 — Kanıt:** F1–F10 ve K1–K29 (düzeltilmiş K12 / K24) birebir; raporda satır numarası yalnız `grep -n` çıktısından
  yazılır.

### Kabul ölçütleri (F) — K1–K29 ek olarak aynen geçerli

- [ ] **F1** `SNAP="C:/Users/omrko/AppData/Local/Temp/claude/e--Proje-Kay-t/4ee78eb5-1a9b-4c88-bf70-52bff8f13b41/scratchpad/g119-readme-kosu1.md"; diff <(tr -d '\r' < "$SNAP") <(tr -d '\r' < README.md) | grep -c '^<'` → **7** · aynı komut `grep -c '^>'` ile → **7** · `wc -l < README.md` → **365**
- [ ] **F2** `grep -c -F 'Yalnız atandığı sınıflar: yoklama, günlük rapor, günlük akış bülteni, sağlık notları, evrak, veli mesajlaşması, ilaç kaydı, gelişim raporu; Öğretmen Odası |' README.md` → **1**
- [ ] **F3** `grep -c -F 'okul verisine yalnız süreli (en çok 2 saat), varsayılan olarak salt okunur ve kayıt altındaki destek oturumuyla; yazma okulun onayına bağlıdır |' README.md` → **1**
- [ ] **F4** `grep -c -F '| Sağlık ve özel durum notları | ✅ | ✅ | kendi sınıfı | — | kendi çocuğu |' README.md` → **1**
- [ ] **F5** `grep -c -F 'platform ekibinin destek oturumu gerekçeyle açılır, en fazla iki saat sürer, varsayılan olarak salt okunurdur, yazma okulun onayına bağlıdır, okul oturumu görür ve sonlandırabilir; oturum işaretlenir ve kaydedilir |' README.md` → **1**
- [ ] **F6** `grep -c -F 'Excel ya da CSV ile toplu içe aktarma dosya başına 2000 satıra kadar çalışır.' README.md` → **1** · `grep -c '500 satır' README.md` → **0**
- [ ] **F7** `grep -c -F -e 'okulun onayladığı' -e 'onayıyla açılır' -e 'okulun ekranında' -e 'sağlık notları (okuma)' -e 'kendi sınıfı, okuma' README.md` → **0**
- [ ] **F8** `grep -c -F 'Ayarlar › Destek' README.md` → **≥ 3** (kanal maddesi + D6 + D7)
- [ ] **F9** `git --no-optional-locks status --porcelain` → yalnız ` M README.md` ve `?? LICENSE` · `git diff --name-only` → yalnız `README.md` · K27'nin beş LICENSE sondası aynen tutar
- [ ] **F10** `cd apps/web && npx vitest run tests/satir-atif-bekcisi.test.ts` → tüm testler geçer (K28 ile aynı)
- [ ] **F11 (denetçi, okuyarak):** Tablo R1 / R2 / K spec §4.4 ile birebir (sed çıkarma + `diff`); D5–D7 düzyazısı kaynakla doğru (`permissions.ts`, `children-import-sabitler.ts`, §5.4, #38); D6 ve D7 yedi olgunun tamamını taşır, her biri ≤ 2 cümle, tek satır.
- [ ] **F12 (denetçi, okuyarak):** F1'in 7 satırı tam olarak D1–D7'ye karşılık gelir (`diff` çıktısındaki `<` satırları: eski R1 `teacher`, eski R1 platform, eski R2 sağlık, eski K hesap verebilirlik, eski Öğrenciler maddesi, eski iki "Destek oturumu" maddesi); başka hiçbir satır değişmemiştir.

### Yasaklar (Koşu 1b)

Koşu 1 yasakları aynen + D1–D7 dışında satır değiştirmek · `LICENSE`a dokunmak · Lisans bölümünü değiştirmek · birden çok
Edit ya da Write · `README.en.md` / dil geçiş satırı.

---

## Koşu 2 — Görev 2: `README.en.md` + dil geçiş satırı

Çağrı: `Workflow({scriptPath, args: {gorev: "G119 Koşu 2", plan: <kart metni>, kabul: [E1…E22], kapsam:
["README.en.md", "README.md"], yasaklar}})`. `README.md`'de dil geçiş satırı (+ boş satır) eklenir ve iki "Excel ile" ifadesi "Excel ya da CSV ile" olur (Koşu 1b düşük bulgusu, D-G119-15); tek gövde Edit (D-G119-13).

**Files:** Create `README.en.md`, Modify `README.md` (dil satırı + boş satır; iki "Excel ile" düzeltmesi).

**Interfaces:**
- Consumes: kabul edilmiş `README.md` (Koşu 1), spec §5 (İngilizce H2 / H3 metinleri, kısa açıklama, dil geçiş
  satırları, terim sözlüğü), spec §4.4 tabloların yapısı.
- Produces: `README.en.md`; `README.md` üst bloğunda "Canlı uygulama" satırının hemen üstünde
  `> 🇹🇷 Türkçe · 🇬🇧 [English](README.en.md)`; "Excel ya da CSV" `README.md`'de üç kez, `README.en.md`'de "Excel or CSV" üç kez.

### Kart metni

- [ ] **Adım 1 — Oku:** spec §5 ve §4.1–4.2; kabul edilmiş `README.md` tamamı.
- [ ] **Adım 2 — Çeviri:** `README.en.md` scratchpad'de yaz: aynı üst blok (H1 İngilizce alt başlıkla `# İLK ADIM PORTAL
  — School Management System`, afiş aynı yol, 5 rozet İngilizce etiketle, kısa açıklama spec §5 birebir, ilk satır
  olarak `> 🇬🇧 English · 🇹🇷 [Türkçe](README.md)` "Live app" satırının hemen üstünde), 17 H2 ve 9 H3 spec §5 metinleriyle,
  her tablo aynı satır sayısıyla, iki mermaid şeması etiketleri İngilizce, komutlar / yollar / değişken adları aynen,
  terim sözlüğü uygulanır; Türkçe arayüz etiketi yalnız ilk geçişte parantez içinde. Write (LF).
- [ ] **Adım 3 — README.md:** Read → TEK gövde Edit (D-G119-13): (a) "**Canlı uygulama:**" ile başlayan satırın hemen üstüne
  `> 🇹🇷 Türkçe · 🇬🇧 [English](README.en.md)` ve ardından boş satır; (b) "Öne çıkanlar" › "**Dışa ve içe aktarma:**" maddesinde ve
  "### Personel ve Servis" › "**Personel:**" maddesinde "Excel ile toplu" → "Excel ya da CSV ile toplu" (iki satır). Toplam
  `git diff --numstat`: eklenen 4, silinen 2.
- [ ] **Adım 4 — Kanıt:** E1–E18, E20–E22 birebir.

### Kabul ölçütleri

- [ ] **E1** `grep -c '^## ' README.en.md` → **17** · **E2** `grep -c '^### ' README.en.md` → **9** · **E3** `grep -c '](#' README.en.md` → **16**
- [ ] **E4** `grep -c -x -F -e '## Contents' -e '## What it is and who it is for' -e '## Highlights' -e '## How it works' -e '## Features' -e '## Roles and permissions' -e '## Data protection, KVKK and GDPR' -e '## Architecture and technology' -e '## Subscription and plans' -e '## Setup and development' -e '## Repository layout' -e '## Deployment and branches' -e '## Roadmap and status' -e '## Support and security reporting' -e '## Contributing and working rules' -e '## License' -e '## History' README.en.md` → **17**
- [ ] **E5** `grep -c -x -F -e '### Student tracking' -e '### Communication' -e '### Accounting' -e '### Staff and transport' -e '### Administration' -e '### Parent portal' -e "### Teachers' Room" -e '### Platform administration' -e '### Shared across every screen' README.en.md` → **9**
- [ ] **E6** `node .claude/araclar/baglanti-tara.js README.en.md` → çıkış **0**, "Kırık bağlantı yok.", "çıpa 16"
- [ ] **E7** `node .claude/araclar/baglanti-tara.js README.md` → çıkış **0**, "Kırık bağlantı yok.", göreli **8** (Koşu 1b'de 7 + dil satırı)
- [ ] **E8** `node .claude/araclar/tablo-tara.js README.en.md` → çıkış **0**, FAZLA 0, kod aralığı 0
- [ ] **E9** `echo "$(grep -c '^|' README.md) $(grep -c '^|' README.en.md)"` → iki sayı **eşit**
- [ ] **E10** `grep -c 'img.shields.io' README.en.md` → **5** · `grep -c '^```mermaid' README.en.md` → **2** · `grep -c 'og-image.png' README.en.md` → **1**
- [ ] **E11** `grep -c -F '> 🇬🇧 English · 🇹🇷 [Türkçe](README.md)' README.en.md` → **1** · `grep -c -F '> 🇹🇷 Türkçe · 🇬🇧 [English](README.en.md)' README.md` → **1**
- [ ] **E12** `git diff --numstat -- README.md` → eklenen **4**, silinen **2** (dil satırı + boş satır; iki "Excel ile" satırı); `git diff --name-only` → yalnız `README.md`; `git --no-optional-locks status --porcelain` → ` M README.md` ve `?? README.en.md` dışında satır yok
- [ ] **E13** `grep -c -w -E 'için|veya' README.en.md` → **0** · `grep -c -w 'ile' README.en.md` → **≤ 1** (yalnız tırnak içindeki "Google ile devam et" arayüz etiketi; başka Türkçe bağlaç / edat yok)
- [ ] **E14** `grep -c -F 'Personal Data Protection' README.en.md` → **≥ 1** · `grep -c -F 'School management system for kindergartens: enrolment, lottery, attendance, fees and parent communication in one panel.' README.en.md` → **1**
- [ ] **E15** `grep -c -i -E 'mone[- ]approved|e-okul integration|bank-grade|military-grade|fully compliant|is compliant|certified' README.en.md` → **0** · `grep -c -E '₺|\bTRY\b|\$[0-9]' README.en.md` → **0** (sözcük sınırı: `VITE_SENTRY_DSN` içindeki TRY sayılmaz — Koşu 2 denetim bulgusu) · `grep -c -i -E 'sms|whatsapp' README.en.md` → **0** · `grep -c -i -P '(?<!\.)claude(?!\.md)|fable|opus|sonnet' README.en.md` → **0**
- [ ] **E16** `tr -cd '\r' < README.en.md | wc -c` → **0** · `echo "$(tr -cd '\r' < README.md | wc -c) $(wc -l < README.md)"` → ilk sayı 0 ya da ikinci sayıya eşit
- [ ] **E17** `node .claude/araclar/satir-atif-tara.js --belgeler --ozet` → `"isaretsiz":0`
- [ ] **E18** `cd apps/web && npx vitest run tests/satir-atif-bekcisi.test.ts` → tüm testler geçer
- [ ] **E19 (denetçi, okuyarak):** bölüm bölüm anlam paritesi (her TR paragraf / madde / tablo satırının karşılığı var, yeni iddia yok); spec §5 terim sözlüğü uygulanmış; Türkçe etiketler yalnız tırnak ya da parantez içinde ve ilk geçişte (E13 istisnası dahil); D-G119-14 olguları İngilizce'de de doğru; rozet etiketleri status-live ve License-proprietary; komut / yol / değişken adları değişmemiş; KVKK ve MEB ilk geçişte açılmış.
- [ ] **E20** `wc -l README.en.md` → `README.md` satır sayısı **± 15** (README.md Koşu 2 sonrası 367)
- [ ] **E21** `grep -c -F 'Excel ya da CSV' README.md` → **3** (taban 1) · `grep -c -F 'Excel ile toplu' README.md` → **0** (taban 2) · `grep -c -F 'Excel or CSV' README.en.md` → **3**
- [ ] **E22** `grep -c '^> \[!NOTE\]' README.en.md` → **1** · `grep -c '^> \[!IMPORTANT\]' README.en.md` → **1** · `grep -c -F 'This section is not legal advice.' README.en.md` → **1** · `grep -c -F 'designed with the core principles of' README.en.md` → **1** (K-G119-3'ün İngilizce karşılığı; "compliant" iddiası E15 ile 0)

### Yasaklar (Koşu 2)

`README.md`'de dil satırı (+ boş satır) ve iki "Excel ile" düzeltmesi dışında değişiklik · parçalı Edit · `LICENSE` · başka dosya · yeni görsel · fiyat / SMS / uyum iddiası /
Claude anlatımı · satır numaralı atıf · H2 / H3 metinlerini spec §5 dışında yazma · DeepL ya da başka çeviri servisi
(metni Sonnet yazar) · `npm run build` / `lint` / e2e.

---

## Koşu 3 — Görev 4: Durum cümlesi (TR + EN) ve bayat sayımlar (kullanıcı kararı K-G119-5, 2026-10-30)

Çağrı: `Workflow({scriptPath: "<depo kökü>/.claude/workflows/fable-opus-sonnet.js", args: {gorev: "G119 Koşu 3",
plan: <kart metni>, kabul: [H1…H13], kapsam: [altı dosya], yasaklar}})`. Çalışma ağacı koşu başında temizdir (C3
`a1347939` + bu hazırlık commit'i). Kaynak olgular spec D-G119-17'de; Sonnet bunları kaynaktan yeniden okur.

**Files:** Modify `README.md` (1 satır, CRLF) · `README.en.md` (1 satır, LF) · `teknik-mimari.md` (3 satır: §5.1
`parent` satırı, §5.3 veli maddesi, §11.1 #35 satırı) · `apps/web/src/routes/router.tsx` (2 yorum satırı) ·
`apps/web/src/routes/portal/parent/layout.tsx` (1 yorum satırı) · `apps/web/tests/ui/sidebar.test.tsx` (1 `it` başlığı).
Kart A = iki README; Kart B = kalan dört dosya. İki kart bağımsızdır, paralel koşar.

### Kart metni

- [ ] **Adım 0 — Onay notu (karta birebir):** kullanıcı mesajı 2026-10-30: "'Yol haritası ve durum' bölümündeki 'ikinci okul
  henüz yok' cümlesi kalmasın silelim. Ayrıca kapsam dışı bulgulardaki işlerin tamamını halledelim." + AskUserQuestion onayı
  aynı gün. "Onay yok" gerekçesiyle durmak bulgudur.
- [ ] **Adım 1 — Oku:** spec §3.1 K-G119-5, §3.2 D-G119-17; kaynaklar `apps/web/src/features/parent-portal/rotalar.ts`
  (`VELI_ALT_ROTALAR`, 11 öğe), `packages/shared/src/children-import-sabitler.ts` (`IMPORT_DOSYA_SATIR_TAVAN`,
  `IMPORT_DOSYA_TAVAN_BYTE`), teknik-mimari §11.1 #30 satırı (`grep -n '^| 30 ' teknik-mimari.md`); hedef satırlar
  `grep -n` ile bulunur (`ikinci okul` · `second school` · `10 alt-rota` · `tavan 500 satır` · `10 slug` ·
  `10 alt-rotaya` · `on alt-rota`).
- [ ] **Adım 2 — Kart A (Sonnet, iki README):** `README.md`: Read → TEK Edit, `old_string` = `geliştiriliyor; ikinci okul
  henüz yok.` → `new_string` = `geliştiriliyor.` (satır sonu içermez; CR'ye dokunulmaz). `README.en.md`: Read → TEK Edit,
  `development; there is no second school yet.` → `development.`. Başka hiçbir satır değişmez.
- [ ] **Adım 3 — Kart B (Sonnet, dört dosya; her dosya Read → Edit, değişiklik başına dar `old_string`):**
  - `teknik-mimari.md` §5.1 `parent` satırı: `portal (10 alt-rota, canlı)` → `portal (11 alt-rota, canlı)`.
  - `teknik-mimari.md` §5.3 veli maddesi: `§11'deki 10 alt-rota` → `§11'deki 11 alt-rota`.
  - `teknik-mimari.md` §11.1 #35: `tavan 500 satır / 2 MB` → `tavan dosya başına 2000 satır / 5 MB (G85)`.
  - `router.tsx` iki yorum: `kaynak) 10 slug'ı.` → `kaynak) 11 slug'ı.` ve `(rotalar.ts) 10 slug'ı,` → `(rotalar.ts) 11
    slug'ı,`.
  - `layout.tsx` yorum: `ile 10 alt-rotaya (bkz.` → `ile 11 alt-rotaya (bkz.`.
  - `sidebar.test.tsx` başlık: `Bugün aktif, on alt-rota öğesi pasif` → `Bugün aktif, on bir alt-rota öğesi pasif`.
  Yorumlara satır numarası yazılmaz (G107); dosyaların CRLF profili korunur (Edit satır sonu içermez).
- [ ] **Adım 4 — Kanıt:** H1–H12 birebir komut + çıktı; raporda satır numarası yalnız `grep -n` çıktısından yazılır.

### Kabul ölçütleri (H) — Git Bash, depo kökü

- [ ] **H1** `grep -c 'ikinci okul' README.md` → **0** · `grep -c 'second school' README.en.md` → **0**
- [ ] **H2** `grep -c -F 'aktif olarak geliştiriliyor.' README.md` → **1** · `grep -c -F 'under active development.' README.en.md` → **1**
- [ ] **H3** `echo "$(tr -cd '\r' < README.md | wc -c) $(wc -l < README.md)"` → **"367 367"** · `echo "$(tr -cd '\r' < README.en.md | wc -c) $(wc -l < README.en.md)"` → **"0 367"**
- [ ] **H4** `git diff --numstat -- README.md README.en.md` → iki satır, her biri **`1 1`**
- [ ] **H5** `node .claude/araclar/baglanti-tara.js README.md --ozet` → çıkış 0, kırık 0 · aynı komut `README.en.md` ile → çıkış 0, kırık 0
- [ ] **H6** `grep -c '10 alt-rota' teknik-mimari.md` → **1** (kalan tek eşleşme §19 G119 kaydı — tarihli satır, ifade tırnak içinde; plan ilk yazımda 0 diyordu, Koşu 3 bölme düzeltmesi / Fable bulgusu D-G119-18) · `grep -c -F '(11 alt-rota, canlı)' teknik-mimari.md` → **1** · `grep -c -F "§11'deki 11 alt-rota" teknik-mimari.md` → **1**
- [ ] **H7** `grep -c -F 'tavan 500 satır / 2 MB' teknik-mimari.md` → **0** · `grep -c -F 'tavan dosya başına 2000 satır / 5 MB (G85)' teknik-mimari.md` → **1** · `grep -c '^| 35 ' teknik-mimari.md` → **1** (satır tek)
- [ ] **H8** `grep -c -F "10 slug'ı" apps/web/src/routes/router.tsx` → **0** · `grep -c -F "11 slug'ı" apps/web/src/routes/router.tsx` → **2** · `grep -c -F '10 alt-rotaya' apps/web/src/routes/portal/parent/layout.tsx` → **0** · `grep -c -F '11 alt-rotaya' apps/web/src/routes/portal/parent/layout.tsx` → **1** · `grep -c -F 'on alt-rota öğesi pasif' apps/web/tests/ui/sidebar.test.tsx` → **0** · `grep -c -F 'on bir alt-rota öğesi pasif' apps/web/tests/ui/sidebar.test.tsx` → **1**
- [ ] **H9** `git diff --numstat -- teknik-mimari.md apps/web/src/routes/router.tsx apps/web/src/routes/portal/parent/layout.tsx apps/web/tests/ui/sidebar.test.tsx` → teknik-mimari **`3 3`**, router **`2 2`**, layout **`1 1`**, sidebar **`1 1`** · satır sonu profili: `tr -cd '\r' < apps/web/src/routes/router.tsx | wc -c` → **843**, layout → **133**, sidebar → **614**, teknik-mimari → **0**
- [ ] **H10** `node .claude/araclar/tablo-tara.js teknik-mimari.md` → çıkış 0
- [ ] **H11** `cd apps/web && npx vitest run tests/ui/sidebar.test.tsx tests/satir-atif-bekcisi.test.ts` → tüm testler geçer (bekçi 116 / 116) · `cd apps/web && npx tsc --noEmit` → çıkış 0
- [ ] **H12** `git --no-optional-locks status --porcelain` → yalnız altı ` M` satırı (iki README, teknik-mimari, router, layout, sidebar) · `git diff --name-only` → aynı altı dosya
- [ ] **H13 (denetçi, okuyarak):** `VELI_ALT_ROTALAR` 11 öğe sayılır; `IMPORT_DOSYA_SATIR_TAVAN = 2000` ve `IMPORT_DOSYA_TAVAN_BYTE = 5 * 1024 * 1024` okunur; iki README'nin Durum satırı anlamca eş ve cümle noktayla biter; teknik-mimari #35 satırının geri kalanı değişmemiştir.

### Yasaklar (Koşu 3)

Altı dosya dışında dosyaya dokunmak · listelenen değişiklikler dışında satır değiştirmek · depo dosyasını Write ile yazmak ·
`README.md`'de birden çok Edit · satır sonu içeren `old_string` · `npm run build` · commit · `.claude/`, `.env`,
`LICENSE`, spec / plan / rapor dosyaları · davranış değiştiren kod değişikliği (yalnız yorum ve başlık metni).

---

## Koşu 3b — Görev 4 ek: teknik-mimari içe aktarma satırlarındaki bayat ifadeler (Koşu 3 denetim bulguları; kullanıcı onayı 2026-10-30)

Çağrı: `Workflow({scriptPath: "<depo kökü>/.claude/workflows/fable-opus-sonnet.js", args: {gorev: "G119 Koşu 3b",
plan: <kart metni>, kabul: [J1…J7], kapsam: ["teknik-mimari.md"], yasaklar}})`. Çalışma ağacı koşu başında temizdir (C5 +
bu hazırlık commit'i). Kaynak olgular spec D-G119-18'de.

**Files:** Modify `teknik-mimari.md` (2 satır: §11.1 #35 satırı — iki ifade; §2 bağımlılık tablosu "Excel içe aktarma"
satırı — bir ifade). Tek kart (Sonnet-A); Sonnet-B'ye iş yok.

### Kart metni

- [ ] **Adım 0 — Onay notu (karta birebir):** kullanıcı AskUserQuestion 2026-10-30: "Evet, Koşu 3b ile düzelt"; önceki
  kullanıcı mesajı aynı gün: "kapsam dışı bulgulardaki işlerin tamamını halledelim". "Onay yok" gerekçesiyle durmak bulgudur.
- [ ] **Adım 1 — Oku:** spec §3.2 D-G119-18; kaynaklar `packages/shared/src/children-import-sabitler.ts` (`IMPORT_ALANLAR`
  18 öğe), `apps/web/src/features/children/import/sablon.ts` (3 `addWorksheet`),
  `apps/web/src/features/children/import/components/ice-aktar-sihirbazi.tsx` (`DOSYA_KABUL = '.xlsx,.csv'`),
  `apps/web/src/features/children/import/ayristir.ts` (`csvAyristir` — `@shared/csv`), `apps/web/package.json`
  (papaparse geçmez). Hedef satırlar: `grep -n '^| 35 ' teknik-mimari.md` ve `grep -n '^| Excel içe aktarma ' teknik-mimari.md`.
- [ ] **Adım 2 — `teknik-mimari.md`: Read → üç dar Edit (satır sonu içermez; LF profili korunur):**
  - #35: `şablon (16 sütun, 3 sayfa)` → `şablon (18 sütun, 3 sayfa)`.
  - #35 durum hücresi: `**exceljs okur, papaparse/CSV YOK** (bağımlılık eklenmedi)` → `**exceljs okur; papaparse yok — CSV
    G85'ten beri \`@shared/csv\` ile** (bağımlılık eklenmedi)`.
  - §2 "Excel içe aktarma" satırı: `**papaparse KULLANILMADI**, CSV kabul edilmez, bağımlılık eklenmedi.` →
    `**papaparse KULLANILMADI**, bağımlılık eklenmedi; CSV G85'ten beri (2026-09-22) depo içi \`@shared/csv\` ile kabul edilir.`
  Başka hiçbir ifade değişmez (#35'in "G64 (2026-09-17)" tarihi ve kalan hücreleri aynen kalır).
- [ ] **Adım 3 — Kanıt:** J1–J6 birebir komut + çıktı; raporda satır numarası yalnız `grep -n` çıktısından yazılır.

### Kabul ölçütleri (J) — Git Bash, depo kökü (belge metni ölçülür — YORUM_OLCUTU_ISTISNASI)

- [ ] **J1** `grep -c -F 'şablon (16 sütun, 3 sayfa)' teknik-mimari.md` → **0** · `grep -c -F 'şablon (18 sütun, 3 sayfa)' teknik-mimari.md` → **1**
- [ ] **J2** `grep -c -F 'papaparse/CSV YOK' teknik-mimari.md` → **0** · `grep -c -F 'CSV kabul edilmez' teknik-mimari.md` → **0** · `grep -c -F "CSV G85'ten beri" teknik-mimari.md` → **2** (taban 0)
- [ ] **J3** `git diff --numstat -- teknik-mimari.md` → **`2 2`** · `tr -cd '\r' < teknik-mimari.md | wc -c` → **0** · `wc -l < teknik-mimari.md` → **9025**
- [ ] **J4** `node .claude/araclar/tablo-tara.js teknik-mimari.md` → çıkış 0
- [ ] **J5** `cd apps/web && npx vitest run tests/satir-atif-bekcisi.test.ts` → 116 / 116
- [ ] **J6** `git --no-optional-locks status --porcelain` → yalnız ` M teknik-mimari.md` · `git diff --name-only` → yalnız `teknik-mimari.md`
- [ ] **J7 (denetçi, okuyarak):** kaynak olgular doğrulanır (`IMPORT_ALANLAR` 18 öğe; 3 `addWorksheet`; `DOSYA_KABUL`; `csvAyristir`; papaparse 0); `git diff -U0 --word-diff=plain -- teknik-mimari.md` yalnız üç ifadeyi gösterir; iki satırın geri kalanı değişmemiştir; §19 satırlarına dokunulmamıştır.

### Yasaklar (Koşu 3b)

`teknik-mimari.md` dışında dosyaya dokunmak · üç ifade dışında satır ya da sözcük değiştirmek · §19 Karar Kaydı satırlarına
dokunmak · depo dosyasını Write ile yazmak · satır sonu içeren `old_string` · `npm run build` · commit · `.claude/`, `.env`,
spec / plan / rapor dosyaları · yoruma ya da hücreye satır numarası yazmak (G107).

---

## Görev 3 — Fable kapanışı

- [x] **Adım 1 — Commit C1 (`4512821a`, Koşu 1b kabul sonrası):** `git add README.md LICENSE` → `docs(readme): README.md ürün
  tanıtımı — amaç, özellikler, roller ve yetkiler, KVKK ve GDPR, GitHub ölçütleri + tescilli LICENSE (G119 Görev 1)`.
- [x] **Adım 2 — GitHub depo bilgileri (spec §7; 2026-10-29 yapıldı, `gh repo view` ile doğrulandı):** `gh repo edit … --description … --homepage … --add-topic …` →
  `gh repo view --json description,homepageUrl,repositoryTopics` çıktısında açıklama K20 cümlesi, ana sayfa
  `https://ilkadimportal.netlify.app`, 15 konu etiketi.
- [x] **Adım 3 — Koşu 2** (`wf_a99a0c3c-f53`, kabul tur 0, Görev 2) → **Commit C2 (`786967d9`):** `git add README.en.md README.md` → `docs(readme): README.en.md
  İngilizce sürüm + dil geçiş satırı (G119 Görev 2)`.
- [x] **Adım 4 — Kapılar (2026-10-30: lint 0 · build 0 · satir-atif-bekcisi 116 / 116 · baglanti-tara iki README 29 / 0 kırık · tablo-tara 0):** `cd apps/web && npm run lint` → 0 · `npm run build` → 0 · `npx vitest run
  tests/satir-atif-bekcisi.test.ts` → yeşil · `node .claude/araclar/baglanti-tara.js README.md` ve `README.en.md` → 0
  kırık · `node .claude/araclar/tablo-tara.js` (teknik-mimari, §19 satırı sonrası) → 0 / 0 / 0.
- [x] **Adım 5 — Kayıt (C3 = kapanış commit'i; rapor `docs/audit/119-readme-yenileme.md`):** teknik-mimari §19'a tek satır (G119 kararları + kapanış; koşu kimlikleri, kabul turu,
  devir sayısı, Fable bulguları) → plan "Koşu kaydı" bölümü → hafıza `g119-readme-yenileme.md` + `MEMORY.md` satırı
  (açık kalem: ekran görüntüleri ayrı iş; 🔒 LICENSE hak sahibi adı doğrulaması) → **Commit C3:** `docs(g119): §19
  kaydı + plan koşu kayıtları + hafıza notu (Görev 3)`.
- [x] **Adım 6 — Rapor (2026-10-30, kapanış mesajı):** kullanıcıya her devir, Fable bulgusu, LICENSE hak sahibi doğrulaması ve "GitHub'daki README
  push'a kadar eski kalır" notu. Push YOK (aşama içi yerel commit kuralı; "şimdi push et" denirse `dev`'e push).

## Görev 4 — Fable kapanışı (Koşu 3)

- [x] **Adım 1 — Hazırlık commit'i C4 (`f581e551`, koşudan ÖNCE):** spec K-G119-5 / D-G119-17 / §4.3 / §10 + plan Koşu 3 bölümü →
  `docs(g119): Koşu 3 hazırlığı — K-G119-5, D-G119-17, kart ve kabul ölçütleri`.
- [x] **Adım 2 — Koşu 3** (`wf_b727d76c-44e`, kabul tur 0; "Script file" yolu doğrulandı) → Fable H1–H12'yi bağımsız yineledi, altı
  diff'i okudu → **Commit C5 (`acfe08b9`):** altı dosya → `docs(g119): Durum cümlesi kaldırıldı (TR + EN) ve bayat sayımlar düzeltildi —
  içe aktarma tavanı 2000 satır / 5 MB, veli portalı 11 alt-rota (Koşu 3)`.
- [x] **Adım 2b — Koşu 3b** (hazırlık C5b `7384c953`; `wf_86bb5ea6-08a`, KABUL tur 0, devir 0) → Fable J1–J6'yı bağımsız yineledi, diff'i
  okudu → **Commit C5c (`2b6bcadf`).**
- [x] **Adım 3 — Kapılar (2026-10-30):** lint 0 · build 0 · satir-atif-bekcisi 116 / 116 · tablo-tara (teknik-mimari, rapor, plan, spec) 0 · baglanti-tara iki README 29 / 0 kırık · satır-atıf belgeler işaretsiz 0.
- [x] **Adım 4 — Kayıt (C6):** teknik-mimari §19 G119 satırına ek (K-G119-5, Koşu 3 / 3b kimlikleri, düzeltilen sayımlar) · rapor
  §2 tablosu, §7 madde 3, §8 ve yeni §10 · plan Görev 4 + "Koşu kaydı" → `docs(g119): Koşu 3 / 3b kaydı — §19 eki,
  kapanış raporu §10, plan koşu kayıtları` · hafıza `g119-readme-yenileme.md` + `MEMORY.md` satırı + `kart-yazim-olcumleri` 52–53.
- [x] **Adım 5 — Rapor (2026-10-30):** kullanıcıya devirler (0), Fable bulguları, kalan 🔒 kararlar (LICENSE adı, push).
- [x] **Adım 6 — Kullanıcı kararları ve push (2026-10-30):** K-G119-6 LICENSE adı doğru (değişiklik yok) · K-G119-7 öğretmenin kendi
  sınıfı için sağlık notu kaydetmesi istenen davranış · K-G119-8 "Şimdi push et" → **Commit C7** (bu kayıt: §19 Ek 2, rapor §7 / §10,
  spec K-G119-6…8) → `git push origin dev` (14 commit, `60d71399` sonrası; G117 plan commit'i `95ce8335` dahil) → `gh run watch`
  ile `ci` (üç `.tsx`, `LICENSE` ve araç dosyası değiştiği için `paths-ignore` engellemez) → **push C7 `744aaa56` ile yapıldı
  (`60d71399..744aaa56`); `ci` 41011107875 yeşil 26 dk 33 s · `saas-e2e` 41013650947 yeşil 9 dk 53 s (74 / 74; CI son adımı tetikledi).** Kayıt C8 yerel.

## Koşu kaydı

### Koşu 1 — `wf_c3121a37-e93` (2026-10-29) — karar RET → YÜKSELTİLDİ (tur 0)

- Bölme: tek parça, Sonnet-A `README.md` + `LICENSE` (LICENSE README'den önce yazıldı; K7 / K26 zamanlaması). Sonnet-B'ye
  iş yok. 3 ajan, 279 araç çağrısı, 68 dk. Devir 0.
- Denetim: K1–K29 yeniden üretildi ve tuttu; sabit bloklar spec ile birebir; 10 olgu kontrolü doğru; tsc 0;
  satir-atif-bekcisi 116 / 116; firebase-guard 6 / 6.
- Ret nedeni (Fable bulgusu, yüksek): spec §4.4 R1 "Platform yöneticisi" ve Tablo K "Hesap verebilirlik" satırları destek
  oturumunu "okulun onayıyla açılır" diye anlatıyordu; kaynak (§5.4, `admin_start_support_session`) oturumu platform
  yöneticisinin gerekçeyle açtığını, varsayılanın salt okuma olduğunu, okulun yalnız yazmayı onayladığını söylüyor (KVKK
  bölümünde korumayı olduğundan güçlü gösteren iddia). Sonnet sabit satıra dokunmadı, farkı `engeller`e yazdı — doğru
  davranış.
- Diğer Fable bulguları (orta): K12 deseni Tablo D'nin `.claude` satırını yakalıyordu (geriye bakış eklendi; E15 de) ·
  K24 `grep -c $'\r$'` Git Bash'te ölçmüyor (`tr -cd '\r'`; E16 ve spec §9 de) · öğretmen sağlık yetkisi R1 / R2'de "okuma"
  yazıyordu, kod (`health.manage`), pgTAP 31 ve §11.1 #15b "kendi sınıfı için kayıt" diyor (teknik-mimari §5.2 tek hücre
  bayattı).
- Sonnet'e düşen bulgular (Koşu 1b'ye taşındı): içe aktarma "500 satır" (kaynak dosya başına 2000, 500 parti; CSV de
  kabul) · "okulun ekranında kırmızı şerit" (şerit destek veren çalışanın ekranında; okul Ayarlar › Destek'te görür) ·
  Lisans üç cümle (spec "en çok üç kısa cümle" olarak gevşetildi, README değişmez) · kanıt özetinde komut çıktısı dışı
  satır numarası.
- Kapsam dışı gözlemler (teknik-mimari, kullanıcıya raporlanır, bu işte düzeltilmez): §11.1 #35 "tavan 500 satır / 2 MB"
  bayat (G85: 2000 / 5 MB) · §5.1 / §5.3 "10 alt-rota" bayat (bugün 11).
- Fable düzeltmesi: spec §3.2 D-G119-14, §4.3, §4.4, §9; plan K12 / K24 / E15 / E16 + Koşu 1b kartı; teknik-mimari §5.2
  "Sağlık/alerji notu" öğretmen hücresi → tek commit (`docs(g119): Koşu 1 denetim düzeltmeleri …`) → Koşu 1b.

### Koşu 1b — `wf_6aa39329-2d5` (2026-10-29) — karar KABUL (tur 0)

- Bölme: tek parça, Sonnet-A `README.md` (D-G119-13 tek gövde Edit); Sonnet-B'ye iş yok. 3 ajan, 151 araç çağrısı, 36 dk.
  Devir 0.
- Denetim: F1 7 / 7 / 365 (hunk'lar 90 · 145 · 163 · 166 · 182 · 209 · 342 = D5 · D6 · D1 · D2 · D3 · D4 · D7); F2–F8 hedefte
  (F8 3); R1 / R2 / K parite diff'leri boş; K1–K29 tuttu; satir-atif-bekcisi 116 / 116; tsc 0. Fable aynı ölçümleri bağımsız
  yineledi (aynı değerler) ve 7 yeni satırı okudu.
- Fable bulguları (2 düşük, ret nedeni değil): spec §4.3 Destek satırında "en fazla 2 saat" eksik (README doğru) · spec "Öne
  çıkanlar (7)" ve "Personel ve Servis" satırları yalnız "Excel ile" diyor, iki sihirbaz da CSV kabul ediyor
  (`DOSYA_KABUL = '.xlsx,.csv'`) → ikisi de spec'te düzeltildi (D-G119-15), README'deki iki satır Koşu 2 kapsamına alındı
  (E12 / E21). Sonnet'e düşen bulgu yok.
- Commit C1 `4512821a`: README.md (365 satır, CRLF) + LICENSE (27 satır, LF).

### Koşu 2 — `wf_a99a0c3c-f53` (2026-10-29/30) — karar KABUL (tur 0)

- Bölme: tek parça, Sonnet-A `README.en.md` (Write, LF) + `README.md` (tek gövde Edit); Sonnet-B'ye iş yok. 3 ajan, 172 araç
  çağrısı, 50 dk. Devir 0.
- Denetim: E1–E22 tuttu (E6 / E7 iki dosyada 29 bağlantı, çıpa 16, göreli 8, kırık 0; E9 83 / 83; E12 numstat 4 / 2; E13 0 / 1;
  E16 CR 0 ve "367 367"; E20 367; E21 3 / 0 / 3; E22 1 / 1 / 1 / 1); E19 okuma: satır satır anlam paritesi, sözlük, D-G119-14
  olguları dört yerde doğru. Tek istisna E15'in ikinci deseni: `TRY` alt dizesi `VITE_SENTRY_DSN`e takıldı (1) — ölçüt kusuru,
  sözcük sınırlı desen 0. Fable aynı ölçümleri bağımsız yineledi ve README.en.md'nin tamamını okudu.
- Fable bulguları (1 orta + 4 düşük, ret nedeni değil): E15 deseni (plan düzeltildi) · spec D-G119-6 üst blok sırası §4.1 ile
  çelişiyordu · spec §8 özeti bayattı (≤ 2 / 0 → 4 / 2) · spec §5 "yalnız tırnak" ile sözlük notu çelişiyordu · plan E19 metni
  koşu metninden dardı — hepsi kapanış commit'inde düzeltildi (D-G119-16). Sonnet'e düşen bulgu yok.
- Commit C2 `786967d9`: README.en.md (367 satır, LF) + README.md (367 satır, CRLF; dil satırı + iki "Excel ya da CSV").

### Koşu 3 — `wf_b727d76c-44e` (2026-10-30) — karar KABUL (tur 0)

- Bölme: planla birebir, iki kart paralel — Sonnet-A `README.md` + `README.en.md` (H1–H5, H12 payı); Sonnet-B
  `teknik-mimari.md` + `router.tsx` + `layout.tsx` + `sidebar.test.tsx` (H6–H11, H12 payı). 4 ajan, 179 araç çağrısı, 30 dk.
  Devir 0. Bölme notu: H6 ilk değeri planın 0'ına karşı 1 olarak düzeltildi (kalan tek eşleşme §19 G119 satırı, tırnak içinde);
  taban ölçümleri (H1 1 / 1 · H6 3 / 0 / 0 · H7 1 / 0 / 1 · H8 2 / 0 / 1 / 0 / 1 / 0 · H11 147 / 147); kapsam dışı yeni gözlem:
  #35 "16 sütun" (18) ve "papaparse/CSV YOK".
- Denetim: H1–H12 yeniden üretildi ve tuttu (H6 1 / 1 / 1; H9 numstat 3 / 2 / 1 / 1 ve CR 843 / 133 / 614 / 0; H10 0; H11
  147 / 147, tsc 0); H13 okuyarak (`VELI_ALT_ROTALAR` 11, 2000 / 5 MB, Durum cümleleri eş ve noktayla biter, #35 geri kalanı
  aynı); ek bekçiler 226 / 226 + 520 / 520. Fable H1–H12'yi bağımsız yineledi (aynı değerler), altı dosyanın word-diff'ini okudu.
- Fable bulguları (1 orta + 2 düşük; ret nedeni değil; Sonnet bulgusu 0): plan H6 değeri (ölçüt kusuru → C5b) · #35 "16 sütun"
  → 18 · #35 "papaparse/CSV YOK" → CSV G85'ten beri `@shared/csv`; Fable tabanda §2 "CSV kabul edilmez" ifadesini de buldu →
  Koşu 3b (kullanıcı onayı AskUserQuestion).
- Commit C5 `acfe08b9`: altı dosya (README 367 / 367; teknik-mimari 3 satır; üç kod dosyasında yalnız yorum / başlık).

### Koşu 3b — `wf_86bb5ea6-08a` (2026-10-30) — KABUL tur 0, devir 0

- Bölme: tek kart, Sonnet-A `teknik-mimari.md` (iki satır, üç dar Edit: #35 "16 sütun" → 18, #35 durum hücresi CSV ifadesi, §2 "CSV kabul edilmez"); Sonnet-B'ye iş yok. 3 ajan, 127 araç çağrısı, 23 dk. Devir 0. Bölme notu: taban J1 1 / 0 · J2 1 / 1 / 0 · 9025 satır; scratchpad simülasyonunda J1 0 / 1 · J2 0 / 0 / 2 · numstat 2 / 2; word-diff parça sayısı ifade sayısından fazla olabilir (§2 ifadesi 1 silme + 3 ekleme parçası) — denetçiye not.
- Denetim: J1–J6 tuttu (J1 0 / 1 · J2 0 / 0 / 2 · numstat `2 2`, CR 0, 9025 · tablo-tara 0 · bekçi 116 / 116 · yalnız ` M teknik-mimari.md`); J7 kesin ölçüm: HEAD `7384c953` blob'una üç değişiklik uygulandı, çalışma ağacıyla bayt bayt aynı; kaynak olgular (`IMPORT_ALANLAR` 18, 3 `addWorksheet`, `DOSYA_KABUL`, `csvAyristir`, papaparse 0) doğrulandı; ek: tsc 0, audit-katalog-dokuman-paritesi 2 / 2. Fable J1–J6'yı bağımsız yineledi.
- Fable bulgusu (1 düşük, ret nedeni değil; Sonnet bulgusu 0): E3 metnindeki "(2026-09-23)" G85 kapanış tarihi değil (2026-09-22; §19 G85 satırı, `docs/audit/85` "Tarih: 2026-09-22"; 23 Eylül PR #130 canlıya çıkış günü) — Fable plan metnini migration damgasından yazmıştı → kapanış commit'inde teknik-mimari §2 ve plan "(2026-09-22)".
- Commit C5c `2b6bcadf`: `teknik-mimari.md` iki satır (üç ifade).
