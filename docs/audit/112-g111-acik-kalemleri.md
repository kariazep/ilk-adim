# 112 — G111 açık kalemleri (G112) — Kapanış raporu

> Tarih: 2026-10-17 (kararlar, koşu) / 2026-10-18 (kapılar, kapanış) · Yazan: Fable 5.1 · Durum: **KAPANDI** (kod
> `feat(g112)`; yayın adımı K-G112-6 — §7). Plan `docs/superpowers/plans/2026-10-17-g112-acik-kalemler.md` (`e2b36324`;
> ayrı spec yok — küçük değişiklik boyu, kararlar §0, tasarım §1a). Kaynak: kullanıcı 2026-10-17 "Kullanıcıya düşenleri ve
> açık kalemleri bana sorarak ilerle ve çöz" (G111 raporu `docs/audit/111-yeni-menusu.md` §7).

## 1. Kararlar

### 1.1 Kullanıcı kararları (AskUserQuestion, birebir)

| # | Soru | Yanıt |
|---|---|---|
| K-G112-1 | "Yeni" düğmesinin ekran okuyucu adı (WCAG 2.5.3) | **Yalnız "Yeni"** (önerilen "Yeni — hızlı ekle" DEĞİL) |
| K-G112-2 | Veli "Bugün" sayfasına mazeret kısayolu | **Evet, formu doğrudan açan kart (Recommended)** |
| K-G112-3 | Pakette kapalı özelliğin kısayolu | **Olduğu gibi kalsın (Recommended)** — iş yok; hedef ekran "… paketinizde açık değil, bizimle iletişime geçin" der, yan menüyle tutarlı |
| K-G112-4 | Eğitim yılı ayarı bayatlayınca | **Panoya hatırlatma (Recommended)** (otomatik devir reddedildi) |
| K-G112-5 | `saglik-kayit` × seed tarih çakışması | **Testin süzgecine açıklama metni (Recommended)** (seed değişmez) |
| K-G112-6 | Kalemler çözülüp kapılar yeşil olunca | **dev'e push + yayın PR'ı (Recommended)** |
| K-G112-7 | Plan onayı | **Onayla, Koşu A'yı başlat (Recommended)** |

### 1.2 Tasarım (plan §1a, D1–D7)

Erişilebilir ad: sözlükten `aria` anahtarı kalktı, tetik `aria-label={LAYOUT_METIN.hizliEylem.baslik}` taşır (640 px altında
metin gizlendiği için öznitelik KALIR; kaldırılsaydı simge-tek düğme adsız kalırdı) · Veli kartı: Bugün sayfasında
`<BugunOzeti />` altına `Card` + `Button asChild > Link` → `/portal/parent/devamsizlik?ekle=1`; devamsızlık rotası
parametreyi render'da türetir (`baslangictaAcik`), efekt `replace` ile siler; `DevamsizlikKarti` diyaloğu `useState`
başlangıcıyla açar (ref/efekt yok) · Pano: `yilDevriGerekli = isOwnerOrAdmin && can('org.settings') && kaynak === 'ayar'
&& yil < defaultAcademicYear(new Date())`; `DikkatGerektirenler` sayaç satırlarının sonuna metin rozetli satır ekler
("Eğitim yılını devredin" / "Bekliyor" → `/settings/okul/egitim-yili`), öğretmende yok, tek başına da kartı açar · e2e:
`MAZERET_ACIKLAMA` sabiti üç süzgeçte; `yeni-menusu.spec.ts`e veli testi.

## 2. Yapılanlar (19 dosya: 9 kaynak, 6 test, 3 e2e, 1 belge)

- **Erişilebilir ad (T1):** `components/layout/messages.ts` (`hizliEylem.aria` silindi), `quick-actions.tsx`; testler
  `kabuk-bildirim` (15 → 16: aria-label 'Yeni' iddiası), `layout`, `topbar-yardim` (ad `baslik`); e2e `yeni-menusu`
  locator'ları, `aidat-kalemler` yorumu (çakışma gerekçesi güncellendi, `exact` kaldı).
- **Veli Bugün kartı + okuyucu (T2):** `routes/portal/parent/bugun.tsx` (kart `bugun-mazeret-karti`: CalendarX2, başlık
  "Çocuğunuz gelemeyecek mi?", açıklama, "Mazeret Bildir" bağlantı-düğmesi), `devamsizlik.tsx` (`useSearchParams`,
  `prev.delete('ekle')` + `replace: true`), `devamsizlik-karti.tsx` (`baslangictaAcik?: boolean`),
  `parent-portal/messages.ts` (`bugun.mazeret`); testler `parent-portal` 160 → 163, `parent-portal-devamsizlik` 8 → 9.
- **Pano hatırlatması (T3):** `routes/dashboard.tsx` (`defaultAcademicYear` ithali, `yilDevriGerekli`),
  `dikkat-gerektirenler.tsx` (prop, `GorunenSatir` `rozet: number | string`, öğretmen dışlaması, gizleme koşulu),
  `dashboard/messages.ts` (`dikkat.yilDevri`); test `dashboard` 68 → 71 (`use-cari-yil` mock'u, bayat / güncel / öğretmen).
- **e2e süzgeci (T1):** `saglik-kayit.spec.ts` doldurma + 3 süzgeç `MAZERET_ACIKLAMA`; yorum seed bağlaşımını anlatır.
- **Belge (T4):** teknik-mimari §9.4 md.15 G112 cümlesi; §19 G112 satırı (K-G112-1…6, dört kalem, gerekçe).

## 3. Koşu — `wf_a1232290-b29` (2026-10-17) — KABUL, tur 0, devir 0

- 4 ajan (Opus böler/denetler, Sonnet-A ‖ Sonnet-B), ≈ 1,46 M token, 79 dk, 423 araç çağrısı. Bölme: planın sahip
  etiketleri korundu — A = T1 + T4 (9 dosya), B = T2 + T3 (10 dosya); kesişim yok; tek çapraz bağımlılık (A'nın veli e2e
  testi ↔ B'nin kartı) iki kartın `arayuzler` alanına aynı metinle yazıldı. Betik bulgusu 0; kart dışı yönlendirme 0.
- Kırmızı-önce (bölme notu düzeltmesi; negatif bekçiler tanım gereği uygulama öncesi yeşil): T1 6 kırmızı / 91 yeşil;
  T2 3 kırmızı (Bugün bağlantısı, `?ekle=1` diyaloğu, kart `baslangictaAcik`), "parametresiz ziyarette diyalog kapalı"
  yeşil; T3 1 kırmızı (bayat ayar satırı), güncel ayar ve öğretmen negatifleri yeşil — ayırt edicilik denetçi mutasyonuyla
  (`<` → `<=` T3-b'yi kırar; `useState(false)` kalırsa T2-b ve kart testi kırılır).
- Plan-metni düzeltmeleri (bölme notu): eslint hedefi "7 kaynak dosya" → 9; `devamsizlik.tsx` 17 → 21 satır;
  `renderRouterAt` zaten `router` döndürüyor; `eslint.config.js`te `react-hooks/refs` kuralı yok ("ref yok" şartı grep ile).
- Fable bulguları (4, düşük — §5.1).

### 3b. Koşu B — `wf_007ef126-d77` (2026-10-18, G112-B) — KABUL, tur 0, devir 0

- Tek kart (Opus kararı: kırmızı-önce sırası — literal güncel + yorumlar eski → bekçi kırmızı → yorumlar → yeşil — ikinci
  yazara bölünürse erken düzeltilip kanıt alınamazdı), Sonnet-A, 5 dosya; 3 ajan ≈ 632 k token, 42 dk, 173 araç çağrısı.
- Kırmızı kanıtı iki katmanlı: literal eski + yeni öz-testler → yalnız "tırnak + `:NN` sayılır" kırmızı; literal yeni +
  yorumlar eski → yalnız ESIK testi kırmızı (`isaretsiz=3`: dashboard / settings-subscription / layout). Denetçi ikisini de
  yalıtılmış kopyada yeniden üretti; AST karşılaştırması (yorumsuz çıktı) dört dosyada HEAD ile aynı.
- Bölme notu düzeltmesi: belge modu toplamı 8840 → 8852 (plan §7 commit'inin tarihli atıfları; işaretsiz 0 ölçütünü etkilemez).
- 1 Fable bulgusu (düşük): Sonnet kanıt biçimi — komut alanında `<…>` yer tutucu, özette komut dışı çıkarım (Koşu A'daki ile
  aynı sınıf); denetçi hepsini bağımsız doğruladı. Öneri: dağıtım betiğinin Sonnet talimatına "komut alanında yer tutucu yasak;
  özet yalnız o komutun çıktısı" cümlesi (betik değişikliği çevrimdışı sınama ister — ayrı küçük iş).

## 4. Kapılar (Fable, 2026-10-18)

| Kapı | Sonuç |
|---|---|
| `tsc --noEmit` | 0 |
| `npm run lint` (web + shared) | 0 |
| Hedefli vitest (6 dosya) | 340 = 16 / 72 / 9 / 163 / 9 / 71 (plan hedefiyle birebir) |
| Tam vitest | **516 dosya / 9 614 test yeşil** (plan beklentisi 9 614 — fark yok) |
| `VITE_GOOGLE_GIRIS=1 npm run build` + `check:bundle` | 0; giriş paketi 249,49 KB ≤ 260 (G111 ile aynı) |
| G107 araçları (kod / başlık / belge) | 0 / 0 / 0 |
| Satır sonları (`git ls-files --eol`) | 13 CRLF + 6 LF korundu; `git diff --check` temiz |
| Plan §2.2 grep ölçütleri | hepsi hedefte (denetçi yeniden ölçtü; Fable: `hizliEylem.aria` 0, 'Hızlı ekle' 0, `^test(` 3, `MAZERET_ACIKLAMA` 3, `bugun-mazeret-karti` 1, `prev.delete('ekle')` 1, `yilDevriGerekli` 2, `K-G112-1` 2) |
| e2e `saglik-kayit` — reset'siz çakışma kanıtı | seed mazereti 19.10–20.10.2026 (dünkü reset +2/+3) = bugünkü fikstür 19.10–20.10 → **1/1 yeşil** (düzeltmeden önce bu durum strict-mode "2 öğe" idi) |
| Tam e2e (aynı gün `db reset` sonrası) | **35 spec / 67 test yeşil** (6,4 dk; yeni veli testi dahil) |
| Görsel kontrol | §6 |
| Koşu B (G112-B): parite / araç üç mod / vitest / eslint / tsc | `diff` boş · işaretsiz 0 / 0 / 0 (kod 303 → 300, başlık 7, belge 8852) · 116 / 72 / 71 / 62 · 0 · 0; grep hedefleri (`":1173`, `":898`, `":471-495` → 0; bekçi `\|":\|` 1; `AYNI ilke` 0, `yilDevriGerekli` 2); satır sonları 2 CRLF + 3 LF; dört dosyada yalnız yorum satırı değişti |

## 5. Bulgular, devirler, dersler

### 5.1 Devirler ve Fable bulguları

Devir yok. Dört Fable bulgusu (hepsi düşük, hiçbiri G112 davranışını etkilemiyor):

1. **Sonnet kanıt biçimi** — komut alanı yazıldığı gibi koşulamayan kısaltmalar (`for … (14 çift + …)`), özette başka
   komutların sonucu; denetçi hepsini bağımsız yeniden üretti. Sonraki kartlara "tam koşulabilir komut, özet yalnız o
   komutun çıktısı" cümlesi (hafıza `kart-yazim-olcumleri` 36).
2. **G107 aracı kör noktası (G112 öncesinden):** dosyasız `:NN` deseni tırnakla başlayan `":1173 …"` biçimini yakalamıyor;
   `ESIK = 0` kapısı bu biçime karşı sahte yeşil. Araç deseni genişletilince `satir-atif-bekcisi.test.ts` parite gereği
   birlikte güncellenmeli. Depo taraması (`["'\`]:NN`): 12 geçiş; 8'i işaretli tarihsel (`eski uygulama, silindi`),
   1'i bekçinin öz-testi, 3'ü işaretsiz bayat — `tests/ui/layout.test.tsx` (G93-A accounting sayaç testi yorumu
   `":1173 sayaçlar…"`), `tests/routes/dashboard.test.tsx` (`":898"teki`), `tests/routes/settings-subscription.test.tsx`
   (`Eski ":471-495" iddiası`).
3. **`layout.test.tsx` bayat atıf** — bulgu 2'nin somut örneği; kart YASAKLAR'ı o dosyada yalnız ad değişimine izin
   verdiği için koşuda düzeltilmedi.
4. **`bugun-ozeti.tsx` yorumu** — "dikkat-gerektirenler.tsx'in AYNI ilkesi (hepsi 0 → hiç render edilmez)" atfı G112'den
   sonra tam doğru değil (hatırlatma satırı sayaçlar 0 iken de kartı açar). Dosya kapsam dışıydı — "değişen kuralı anan
   dosyalar kapsamda" dersinin boşluğu; davranış etkisi yok.

**G112-B — YAPILDI (K-G112-9 "Evet, planla ve koştur", 2026-10-18):** Fable aracı v8.4 (`32c00bc8`: `DOSYASIZ` ön ek
grubuna `":NN` / `':NN`; tırnak önünde kimlik karakteri yoksa — JSON anahtarları eşleşmez; kod modu 300 → 303, işaretsiz 0 → 3
tam beklenen üç atıf) → Koşu B `wf_007ef126-d77` (§3b) → `d6e47f54`: bekçi paritesi (diff boş) + iki öz-test (114 → 116), üç
bayat atıf simge adına (layout → `it('sayaçlar useShiftCounts verisiyle …')`; dashboard → `it('sorgu hatasında mesaj + "Tekrar
dene" gösterir')`; settings-subscription → G103-B öncesi testin başlığı, `git show e9feed21^` ile doğrulandı),
`bugun-ozeti.tsx` yorumu (`yilDevriGerekli` notu). Araç üç mod yeniden 0 (kod 303 → 300). Yalnız yorum ve bekçi; ürün
davranışı değişmedi.

### 5.2 Kapsam dışı bulgular

- `e2e/aidat-kalemler.spec.ts` yorumu: "Hızlı ekle" çakışma gerekçesi G112 ile anlamsızlaştı — koşuda yeniden yazıldı
  (`exact` kararı korundu). Başka bulgu yok.

### 5.3 Dersler (hafızaya işlendi)

- Bash katmanı heredoc içinde de çift ters bölüyü teke indirir → JS yardımcı betiklerinde ters bölü yazılmaz
  (`String.fromCharCode(92)`).
- Yeni güne geçince yerel yığın kontrol edilir: Docker Desktop kapanmış olabilir; `supabase stop` + `start` veri hacmini
  korur — dünkü seed, süzgeç düzeltmesinin doğal çakışma kanıtını verdi (reset'siz koşu önce, reset sonra).
- Negatif bekçi testleri kırmızı-önce sayımına girmez; kart "N kırmızı" yazarken negatifleri ayırır.
- Değişen bir kuralı anan dosyalar (yorumda bile) kapsam listesine alınır (`bugun-ozeti.tsx` örneği).

## 6. Tarayıcı turu

Playwright MCP, `vite preview` 4173 (bayraklı build), bugünkü `db reset` sonrası seed hesapları, 2026-10-18 22:17–22:20 TSİ.

| Kontrol | Sonuç |
|---|---|
| Veli Bugün kartı (demo-veli, 1280 açık) | Künye ve sayaçların altında "Çocuğunuz gelemeyecek mi?" + açıklama + "Mazeret Bildir" bağlantı-düğmesi (`href=/portal/parent/devamsizlik?ekle=1`) |
| Kart → form | Tıklayınca `/portal/parent/devamsizlik`, "Mazeret Bildir" diyaloğu açık (tarihler bugün, tür Hastalık), adres `?ekle` taşımıyor; Escape ile kapanır |
| 320 px açık / koyu | Kart dikey sarar, düğme tam genişlik değil ama ekran içinde; alt gezinme çubuğu altta; yatay taşma yok |
| Pano hatırlatması (demo-mudur) | Demo okula geçici `organization_settings` satırı `2025-2026` → "Dikkat Gerektirenler" son satırı "Eğitim yılını devredin" + `Bekliyor` rozeti → `/settings/okul/egitim-yili` (Okul ayarları sayfası açıldı); satır silinince (ayar yok → `turetilmis`) hatırlatma kayboldu |
| "Yeni" tetiği | `button[aria-label="Yeni"]` var, `aria-label="Hızlı ekle"` yok; görünen metin "Yeni" (G101 görünümü değişmedi) |

Bulgu yok. Ekran görüntüleri `apps/web/.playwright-mcp/` (izlenmeyen dizin).

## 7. Sonraki adımlar ve 🔒

- **K-G112-6:** `dev`'e push → dev→main yayın PR'ı → CI yeşil → merge (merge commit) → deploy → kimliksiz canlı duman.
  **YAPILDI (2026-10-18):** `dev` push `3de6d9da..e9b9a0d8` (28 commit) → PR #139 "Sürüm G110–G112" → CI iki `ci` koşusu
  yeşil (push 22 dk 0 s; PR 25 dk 39 s) → K-G112-8 (canlı Supabase "Confirm email" AÇIK teyidi; canlıda 3 hesap, 0
  doğrulanmamış) → merge commit `5233a9d1` 22:49 TSİ → deploy koşusu `39160551385` 2 dk 25 s yeşil (Supabase migrations +
  functions, Netlify). Kimliksiz duman: `/`, `/login`, `/hukuki/aydinlatma`, `/portal/parent` 200; giriş paketi
  `index-DLDjyasR.js`te "Hızlı ekle" 0; canlı sözlük parçalarında "Çocuğunuz gelemeyecek mi" + "Mazeret Bildir"
  (parent-portal), "Eğitim yılını devredin" (dashboard); canlı DB'de `eposta_dogrulanmis()` var, son migration
  `20261015100000`, doğrulanmamış hesap 0. **G110 + G111 + G112 CANLIDA.**
- 🔒 **Kimlikli canlı duman (kullanıcı):** kurucu hesabıyla "Yeni" menüsü (ekran okuyucu adı "Yeni"), pano "Dikkat
  Gerektirenler" (ayar güncelse satır görünmez), veli hesabıyla Bugün "Mazeret Bildir" kartı → form açılır.
- **G112-B** (§5.1 önerisi) — kullanıcı kararı.
- Paket kapısı (K-G112-3) kapalı; yeniden önerilmez.
