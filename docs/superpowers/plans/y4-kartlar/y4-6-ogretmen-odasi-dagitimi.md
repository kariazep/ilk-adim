# Koşu Y4-6 — Öğretmen Odası dağıtımı: paket kartı

> **Aşama planı:** `docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md` (ONAYLI 2026-11-17).
> **Düzen:** CLAUDE.md "Çalışma düzeni" — üç Opus 5.5 işçi oturumu (`start_session`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`), lider Fable 5.2 (`high`). **DURUM: ONAYLI 2026-11-23 — kullanıcı "Onaylıyorum" (üç paket,
> kabul ölçütleri, F1–F10 itirazsız).**
> Ön karar kullanıcıdan alındı (2026-11-23): **"Sayfa şimdi tamamen kalksın"** — `/portal/teacher` ve bütün `?sekme=`
> adresleri yönlenir; Mesajlar ve Gelişim Raporu ekranları öğretmen için erişilmez olur (bileşen dosyaları Y4-9'a dek
> kullanılmayan kod olarak durur); öğretmen–veli mesajlaşma ve gelişim raporu e2e adımları bu koşuda silinir / kırpılır.
> Taban: HEAD `82ed5e0d` · vitest 428 / 7 985 · pgTAP 119 / 5 521 · public işlev 214 · e2e 31 spec dosyası.
> **Bu koşuda veritabanı ve sunucu programı değişikliği YOK; yeni npm paketi YOK.**
> **Dosya listesi genişlemesi (2026-11-23, lider kusuru — kullanıcı "Evet, ikisi de"):** P1'e iki kalem eklendi.
> (1) `src/features/teacher-portal/api.ts` SİLİNİR: kart "yalnız taslak okuması çıkar" diyordu, dosyada başka dışa
> aktarım kalmadığı ölçülmemişti. (2) Silinen sayfaya atıf yapan bayat YORUM satırları düzeltilir (yalnız yorum):
> `src/features/teacher-portal/components/{galeri-sekmesi,sekme-cubugu,sohbet-akisi}.tsx`,
> `src/features/bulletins/components/gunluk-akis-sekmesi.tsx`, `src/features/bulletins/api.ts`,
> `src/features/guardians/use-veliler.ts`, `src/routes/attendance/alerts.tsx`, `src/routes/help.tsx`.

**İş:** "Öğretmen Odası" sayfası dağıtılır (tasarım §5; K-Y4-5): Günlük Akış ve Galeri kendi sayfalarına taşınır, eski
adresler yönlenir, menü / hızlı eylem / komut kutusu hedefleri yeni adresleri gösterir, "Şube Taslakları" sekmesi kalkar.

## Kanıt (lider ölçtü, 2026-11-23)

| Bulgu | Kanıt |
|---|---|
| Sayfanın 7 sekmesi | `features/teacher-portal/components/sekme-cubugu.tsx`: `yoklama`, `mesajlar`, `galeri`, `gunluk-akis`, `ilac`, `gelisim`, `taslaklar`; sayfa `routes/portal/teacher.tsx` (133 satır) |
| Sekmelerin bileşenleri | `YoklamaYonlendirmeKarti`, `MesajlarSekmesi`, `GaleriSekmesi`, `GunlukAkisSekmesi` (`features/bulletins`), `IlacKayitlari` (`features/medication`; Y4-1'den beri Sağlık'ta da var), `GelisimSekmesi`, `SubeTaslaklariSekmesi` |
| Sayfanın erişim kuralı | muhasebe yetkisiz (`role === 'accounting'`); `bultenYazabilir = can('bulletin.write')`; `rolOwnerAdmin` galeri silme kuralı |
| Eski adresi kullanan kaynaklar | `nav-items.ts` (`OGRETMEN_ODASI`, `MESAJLAR_OGRETMEN`, `GALERI_OGRETMEN`, `GUNLUK_AKIS_OGRETMEN`, `GUNLUK_AKIS_YONETICI`), `hizli-eylemler-katalog.ts` (`GUNLUK_AKIS`, `FOTOGRAF_PAYLAS`, `ILAC_KAYDI`), `sidebar.tsx` (öğretmen rozeti), `help/icerik/konular-ogretmen.ts` (6 konu), `konular-yonetici.ts` (2 konu), `router.tsx` |
| Yönetici menüsü | İletişim: `MESAJLAR_YONETICI` (`/messages`), `GUNLUK_AKIS_YONETICI`, Duyurular, Görüşme Notları, Takvim · Personel & Servis: Personel, `OGRETMEN_ODASI`, Servis; Galeri öğesi YOK |
| Öğretmen menüsü | üst: Genel Durum, `OGRETMEN_ODASI`, Yardım · İletişim: Mesajlar, Galeri, Günlük Akış, Duyurular, Takvim |
| Sayfa testleri | `tests/routes/teacher-portal.test.tsx`, `-dar`, `-gelisim`, `-gunluk-akis`, `-ilac`; `tests/features/teacher-portal-sube-taslaklari.test.tsx` |
| Adı anan öbür testler | `alt-gezinme`, `hizli-eylemler-katalog`, `yardim-icerik`, `sidebar`, `topbar-yardim` (`/portal/teacher?sekme=ilac` örnek yolu), `routes/messages` (yorum), `sayfa-aciklama-uzunlugu` (`teacher-portal.aciklama` satırı) |
| Bileşenlerin sayfa dışı tüketicileri | `sekme-cubugu` ve `sohbet-akisi` → `routes/dev/showcase/iletisim-section.tsx`; `yoklama-yonlendirme-karti` ve `sube-taslaklari-sekmesi` → yalnız sayfa; `fetchSharedDistributions` → yalnız `sube-taslaklari-sekmesi` + `teacher-portal/api.ts` |
| e2e kullanımları | `iletisim.spec.ts` (öğretmen ↔ veli mesaj + medya paylaşımı + okul izolasyonu; ikinci test veli Mesajlar kartı), `saglik-kayit.spec.ts` (öğretmen sayfasında ilaç + gelişim; okul izolasyonu), `sube-dagitimi.spec.ts` ikinci test (öğretmen `?sekme=taslaklar`) |
| Tarama betikleri | `scripts/ui-tarama.mjs` (8 `portal/teacher` rotası), `scripts/buton-tarama.mjs` |
| Yönlendirme bekçisi | `tests/routes/eski-yol-yonlendirme.test.tsx` (15 çift, literal 3); `docs/route-redirects.md` |

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Yeni sayfalar:** `/daily-flow` (başlık "Günlük Akış", açıklama "Sınıfın günlük akış bülteni: hazırlama,
  yazdırma ve kopyalama.") ve `/gallery` (başlık "Galeri", açıklama "Sınıf fotoğraf ve videoları: ekleme ve klasöre
  kaydetme."). Erişim eski sayfayla aynı: muhasebe yetkisiz ekranı görür; yazma `bulletin.write` iznine, galeri silme
  eski kurala bağlı.
- **F2 — Eski adresler (tam tablo):** `?sekme=gunluk-akis` → `/daily-flow` · `?sekme=galeri` → `/gallery` ·
  `?sekme=ilac` → `/health?sekme=ilac` · `?sekme=yoklama` → `/attendance` · parametresiz `/portal/teacher`,
  `?sekme=mesajlar`, `?sekme=gelisim`, `?sekme=taslaklar` ve bilinmeyen değerler → `/` (Genel Durum).
- **F3 — Silinenler:** sayfa (`routes/portal/teacher.tsx`), "Şube Taslakları" sekmesi ve onun veri okuması, yoklama
  yönlendirme kartı, beş sayfa testi ve taslak testi. **Kalanlar (Y4-9'a dek kullanılmayan kod):** Mesajlar sekmesi
  (+ konuşma listesi, sohbet akışı), Gelişim sekmesi, sekme çubuğu (vitrin sayfası kullanıyor).
- **F4 — Galeri bileşenleri yerinde kalır:** `galeri-sekmesi.tsx` ve `medya-yukleme-karti.tsx` bu koşuda
  `features/teacher-portal` altından TAŞINMAZ (metinleri o klasörün metin dosyasına bağlı); yeni `/gallery` sayfası
  onları oradan kullanır. Dosya taşıma Y4-9'da, klasör dağıtılırken yapılır.
- **F5 — Yönetici menüsü:** "Günlük Akış" `/daily-flow`a gider; "Öğretmen Odası" öğesi kalkar; İletişim grubuna
  "Galeri" (`/gallery`) Takvim'den önce eklenir. Öğe sayısı değişmez.
- **F6 — Öğretmen menüsü (hesap Y4-9'a dek var):** "Öğretmen Odası" ve "Mesajlar" öğeleri kalkar; "Galeri" → `/gallery`,
  "Günlük Akış" → `/daily-flow`. Öğretmenin okunmamış mesaj rozeti kalkar.
- **F7 — Hızlı eylemler:** "Günlük Akış" → `/daily-flow`, "Fotoğraf Paylaş" → `/gallery`, "İlaç Kaydı" → `/health?sekme=ilac`.
- **F8 — Yardım Merkezi:** yolu değişen konular yeni adrese çekilir (Günlük Akış, Galeri, İlaç); ekranı kalkan konular
  (Öğretmen Odası, öğretmenin Mesajlar ve Gelişim konuları) ve onlara bağlı sık sorulanlar kalkar.
- **F9 — e2e:** öğretmen arayüzünden mesaj gönderme / okuma ve gelişim raporu adımları kalkar; medya paylaşımı `/gallery`,
  ilaç kaydı `/health?sekme=ilac` üzerinden sürer; `sube-dagitimi` ikinci testi (öğretmen taslağı görür) silinir. Eski
  adreslerin yönlenmesi yeni kısa bir spec ile ölçülür. P3, P1 ve P2 bitip lider build aldıktan SONRA açılır.
- **F10 — Kapsam dışı bırakılanlar:** Şube Dağıtımı'ndaki "öğretmenlerle paylaş" düğmesi (paylaşılan taslağı gösterecek
  ekran kalkıyor) ve `get_shared_distributions` işlevi → Y4-7 (sınıf–öğretmen ataması koşusu aynı işlevi yeniden yazıyor);
  yöneticinin `/messages` sayfası ve mesaj tabloları → Y4-9 / Y4-10.

## Paketler arası arayüz (önceden sabit)

- Rotalar (P1): `/daily-flow` → `src/routes/daily-flow/index.tsx`, `/gallery` → `src/routes/gallery/index.tsx` (ikisi de
  varsayılan dışa aktarım, tembel yüklenir, eski rotanın bulunduğu koruma ağacında). `/portal/teacher` rotası F2 tablosunu
  uygulayan küçük bir yönlendirme bileşenine bağlanır.
- Menü ve hızlı eylem hedefleri (P2) F5–F7'deki adresleri birebir kullanır; P2 rota dosyalarına, P1 menü dosyalarına dokunmaz.
- Metinler: sayfa başlık / açıklamaları F1'deki dizelerle P1'de; menü etiketleri mevcut `NAV_METIN.oge.gunlukAkis` /
  `galeri` anahtarlarıyla (yeni etiket yazılmaz).

## Paketler (dosyalar çakışmaz; yollar `apps/web/` altında, aksi yazılmadıkça)

### P1 — Yeni sayfalar + yönlendirme + sayfa sökümü · efor `medium` · `frontend-design` devrede

**Silinir:** `src/routes/portal/teacher.tsx`, `src/features/teacher-portal/components/sube-taslaklari-sekmesi.tsx`,
`src/features/teacher-portal/components/yoklama-yonlendirme-karti.tsx`, `tests/routes/teacher-portal.test.tsx`,
`tests/routes/teacher-portal-dar.test.tsx`, `tests/routes/teacher-portal-gelisim.test.tsx`,
`tests/routes/teacher-portal-ilac.test.tsx`, `tests/routes/teacher-portal-gunluk-akis.test.tsx`,
`tests/features/teacher-portal-sube-taslaklari.test.tsx`

**Yeni:** `src/routes/daily-flow/index.tsx`, `src/routes/gallery/index.tsx`,
`src/routes/portal/ogretmen-odasi-yonlendirmesi.tsx`, `tests/routes/daily-flow.test.tsx`, `tests/routes/gallery.test.tsx`

**Değişir:** `src/routes/router.tsx`, `src/features/teacher-portal/api.ts` (yalnız taslak okuması çıkar),
`src/features/teacher-portal/messages.ts` (yalnız tüketicisi kalmayan sayfa / taslak / yoklama kartı metinleri çıkar; yeni
sayfa metinleri eklenir), `tests/routes/eski-yol-yonlendirme.test.tsx`, `tests/appshell-lazy-guard.test.ts`,
`tests/features/sayfa-aciklama-uzunlugu.test.ts` (yalnız `teacher-portal.aciklama` satırı çıkar, iki yeni sayfa satırı
girer), `tests/h1-parite-guard.test.ts` ve `tests/features/kart-basligi-paritesi.test.ts` (ikisi yalnız sayım / liste
iddiası bozulursa), depo kökünde `docs/route-redirects.md`

**İş:** F1–F4. Yeni sayfalar eski sayfanın ilgili sekme gövdesini AYNEN taşır (sınıf seçimi, yazma / silme kuralları,
yetkisiz ekranı); `GunlukAkisSekmesi` ve `GaleriSekmesi` bileşenlerinin içi değişmez. **Test kapsamı korunur:** silinen
`teacher-portal-gunluk-akis.test.tsx` içindeki bütün senaryolar `daily-flow.test.tsx`e, `teacher-portal.test.tsx` /
`-dar` içindeki galeri senaryoları `gallery.test.tsx`e yeni sayfayı çizerek taşınır (raporda eski → yeni test sayısı);
ilaç, gelişim, mesaj ve taslak senaryoları silinir. Yönlendirme bileşeni F2 tablosunu uygular; `eski-yol-yonlendirme`
testine F2'nin her satırı girer. Silinecek her dosya için dışa aktarımlarını ve onu ADIYLA ya da SAYIYLA anan testleri
önce ölç; listede olmayan bir tüketici çıkarsa DUR ve sor.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata (hata P2'nin yarım işindeyse dokunma, raporla).
- `npx vitest run tests/routes/daily-flow.test.tsx tests/routes/gallery.test.tsx tests/routes/eski-yol-yonlendirme.test.tsx tests/appshell-lazy-guard.test.ts tests/h1-parite-guard.test.ts tests/features/kart-basligi-paritesi.test.ts tests/features/sayfa-aciklama-uzunlugu.test.ts tests/features/teacher-portal tests/features/bulletins tests/print-alanlari.test.tsx tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts`
  → 0 fail. Yeni testler: F2'nin her satırı · muhasebe iki yeni sayfada yetkisiz ekranını görür · `bulletin.write`
  yokken Günlük Akış salt okunur · taşınan senaryolar.
- `grep -rnE "routes/portal/teacher|TeacherPortalPage|SubeTaslaklariSekmesi|YoklamaYonlendirmeKarti|fetchSharedDistributions" src tests`
  → 0 satır.
- `npx eslint src/routes src/features/teacher-portal` → 0 hata.

### P2 — Menü, hızlı eylem, rozet, yardım, tarama betikleri, belge · efor `medium`

**Değişir (tam liste):** `src/components/layout/nav-items.ts`, `src/components/layout/hizli-eylemler-katalog.ts`,
`src/components/layout/sidebar.tsx`, `src/components/layout/messages.ts`, `src/features/help/icerik/konular-ogretmen.ts`,
`src/features/help/icerik/konular-yonetici.ts`, `src/features/help/icerik/sss.ts`, `scripts/ui-tarama.mjs`,
`scripts/buton-tarama.mjs`, `tests/nav-items-ozet.test.ts`, `tests/ui/sidebar.test.tsx`,
`tests/components/alt-gezinme.test.tsx`, `tests/components/hizli-eylemler-katalog.test.ts`,
`tests/components/komut-kutusu-mantik.test.ts`, `tests/components/komut-kutusu.test.tsx`,
`tests/features/yardim-icerik.test.ts`, `tests/ui/topbar-yardim.test.tsx` (yalnız örnek yol), `tests/routes/messages.test.tsx`
(yalnız bayatlayan yorum), depo kökünde `teknik-mimari.md` (§13 ve §19 HARİÇ)

**İş:** F5–F8. Menü ağaçları ve hızlı eylem hedefleri; öğretmen rozeti satırı ve yalnız onun kullandığı kod; tüketicisi
kalmayan `ogretmenOdasi` etiketi; yardım konuları ve sık sorulanlar; tarama betiklerinde `portal/teacher` rotaları yerine
`/daily-flow`, `/gallery`; `teknik-mimari.md`de rota tablosu, menü ağaçları, hızlı eylemler, yönlendirme notu. Silinecek her
ad için tüketici araması anahtar ve simge adıyla yapılır (testler ve yorumlar dahil); liste dışı tüketici çıkarsa DUR ve sor.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata (hata P1'in yarım işindeyse dokunma, raporla).
- `npx vitest run tests/nav-items-ozet.test.ts tests/ui/sidebar.test.tsx tests/components/alt-gezinme.test.tsx tests/components/hizli-eylemler-katalog.test.ts tests/components/komut-kutusu-mantik.test.ts tests/components/komut-kutusu.test.tsx tests/components/sekme-katalogu.test.ts tests/features/yardim-icerik.test.ts tests/ui/topbar-yardim.test.tsx tests/routes/messages.test.tsx tests/features/dikkat-href-senkron.test.tsx tests/features/veli-rota-senkron.test.tsx tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts`
  → 0 fail (rapor: yönetici menü sayısı aynı, öğretmen menü sayısı eski → yeni, yardım konu sayıları eski → yeni).
  `tests/features/yardim-icerik.test.ts` P1 yeni rotaları eklemeden önce "geçersiz yol" verebilir — o durumda dokunma,
  raporla (lider birleşik ağaçta ölçer).
- `grep -rnE "portal/teacher" src/components src/features/help scripts` → 0 satır.
- `npx eslint src/components/layout src/features/help` → 0 hata · `node .claude/araclar/tablo-tara.js teknik-mimari.md` çıkış 0.

### P3 — e2e uyarlama + yönlendirme spec'i · efor `medium` · e2e komutlarının TEK sahibi · P1 ve P2'den SONRA açılır

**Yeni:** `e2e/ogretmen-odasi-yonlendirme.spec.ts`
**Değişir:** `e2e/iletisim.spec.ts`, `e2e/saglik-kayit.spec.ts`, `e2e/sube-dagitimi.spec.ts`

**İş:** F9. Öğretmen arayüzünden mesaj ve gelişim adımları kalkar; medya paylaşımı ve okul izolasyonu adımları `/gallery`,
ilaç adımları `/health?sekme=ilac` üzerinden sürer; `iletisim` ikinci testi öğretmen arayüzüne bağlıysa silinir, değilse
kalır (raporda gerekçe); `sube-dagitimi` ikinci testi silinir. Yeni spec: kurucu girer, F2 tablosundaki adreslere gider,
vardığı adresi ve sayfa başlığını doğrular; menüde "Öğretmen Odası" yoktur, "Galeri" ve "Günlük Akış" yeni sayfaları açar.
`../src/` altından `zod`a uzanan DEĞER içe aktarması yok (`e2e-import-zinciri-bekcisi`); çıplak `page.getByText` yok.
Bir spec dosyası tümüyle boşalıyorsa DUR ve sor (dosya silme kararı liderindir).

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata · `npx vitest run tests/e2e-import-zinciri-bekcisi.test.ts tests/e2e-fikstur-deseni.test.ts` → 0 fail.
- Lider `db reset` + build yaptıktan sonra: `npx playwright test --config=e2e/playwright.config.ts ogretmen-odasi-yonlendirme iletisim saglik-kayit sube-dagitimi` → 0 failed
  (rapor: her spec'te silinen / uyarlanan adımlar ve test sayısı eski → yeni).
- `grep -rn "portal/teacher" e2e` → yalnız `ogretmen-odasi-yonlendirme.spec.ts` (eski adresleri ziyaret eden satırlar).

## Her işçi için ortak kurallar (brief'e birebir girer)

- "Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın." Yalnız kendi paketinin dosyalarına dokun;
  başka dosya gerekiyorsa ya da kart belirsizse DUR ve lidere sor.
- Depo dosyaları yalnız Edit aracıyla (önce Read); yeni dosya Write ile. Silme yalnız karttaki dosyalar (`rm`). Kabul
  komutunda adı geçen (ya da komuttaki dizinde koşan) bir test dosyasında yalnız sayım / liste iddiası güncellenecekse
  lidere bildirip güncelleyebilirsin; başka her dosya için DUR ve sor.
- Commit, dal, push, `npm install`, `npm run build`, veritabanı komutu YOK; e2e yalnız P3. `tsc --noEmit` başka paketin
  yarım işinden hata verirse o dosyaya dokunma, raporla.
- Arayüz metni i18n anahtarıyla; tasarım token'ları; ham `<button>` / `<input>` yok; `dark:` yok; yoruma ve test başlığına
  satır numarası yazılmaz; istenmemiş özellik / soyutlama / komşu kod "iyileştirmesi" yok. Kendi değişikliğinin kullanılmaz
  bıraktığı import / değişken / metin anahtarı silinir; F3'te "kalanlar" diye sayılan dosyalara DOKUNULMAZ.
- Gizli değer (şifre, anahtar, jeton) hiçbir çıktıya yazılmaz; `.env` dosyaları okunmaz. Rapor: silinen + değişen + yeni
  dosyaların tam listesi + her kabul ölçütü için komut ve çıktı özeti + "Kapsam dışı bulgular".

## Review Focus (lider kabulde ayrıca bakar)

1. **Yarım yönlendirme (aşama planı Review Focus 1):** F2'nin her satırı vitest + e2e + lider tarayıcıda; kaynakta
   `portal/teacher` yalnız yönlendirme bileşeni, rota satırı ve `docs` / test tablosunda.
2. **Test kapsamı kaybı:** Günlük Akış ve Galeri senaryoları yeni sayfa testlerine taşındı mı → eski / yeni test sayısı.
3. **Öğretmen hesabı ölü bağlantıya düşmesin:** öğretmen menüsündeki her öğe açılır → `ui:tara` öğretmen rolü.
4. **Yetki kayması:** muhasebe yeni sayfaları açamaz; `bulletin.write` olmayan yazamaz → vitest.
5. **Komut kutusu ve hızlı eylemler:** "Günlük Akış", "Galeri", "Fotoğraf Paylaş", "İlaç Kaydı" yeni adreslere gider →
   `komut-kutusu`, `yeni-menusu` e2e.

## Lider kabulü (işçi raporuna dayanılmaz)

- [x] `git status --short` ↔ üç paket listesi (fazla / eksik dosya 0; silinen 9 dosya birebir + onaylı genişlemeyle
      `features/teacher-portal/api.ts` = 10)
- [x] `tsc --noEmit` · tam `npx vitest run` · `npm run lint` · `npm run build` + `check:bundle` + `check:headers`
- [x] `git diff --stat -- supabase packages` → boş · `package.json` / `package-lock.json` değişmedi
- [x] P3 e2e + lider ayrıca (`db reset` sonrası): `ogretmen-odasi-yonlendirme` + `iletisim` + `saglik-kayit` +
      `sube-dagitimi` + `komut-kutusu` + `yeni-menusu` + `temel-akis` + `operasyon` + `yardim-merkezi`
- [x] Görsel tur (açık + koyu): `/daily-flow`, `/gallery`, F2'deki beş eski adres, yönetici ve öğretmen menüsü
- [x] `ui:tara` yönetici + öğretmen (375 / 1280) temiz

> **Koşu kaydı Y4-6 (2026-11-23) — üç paket, iki tur (P1 + P2 koşut; lider build + `db reset`; P3 e2e); geri gönderim 0;
> işçi sorusu 1 (P1, kart kusuru: `teacher-portal/api.ts` boşaldı + bayat yorumlar → kullanıcı "Evet, ikisi de").**
> **Kapsam:** silinen 10, yeni 6 (3 kaynak + 2 test + 1 e2e), değişen 34 (+ lider: bu kart); fazla / eksik 0.
> `supabase/`, `packages/`, `package.json`, `package-lock.json` farkı boş. Toplam fark: 391 satır girdi, 4 040 satır çıktı.
> **Lider ölçümleri (işçi raporuna dayanılmadı; birleşik ağaçta, P1 ek işi ve P3 sonrası):** `tsc --noEmit` 0 hata ·
> `npm run lint` çıkış 0 · tam vitest 424 dosya / 7 931 test (taban 428 / 7 985: altı sayfa testi silindi, iki yeni
> sayfa testi geldi; +1 test `e2e-import-zinciri-bekcisi`nin yeni spec dosyası için ürettiği test) · build +
> `check:bundle` 254,35 KB (bütçe 296) + `check:headers` · e2e (`db reset` sonrası güncel build'e karşı, dokuz spec)
> 24 / 24 · `ui:tara` (yeniden `db reset` sonrası) yönetici + öğretmen × 375 / 1280, 63 rota: yatay taşma 0, h1≠1 0,
> kırpılan eylem 0; başlık atlaması 7 (yönetici 4 + öğretmen 3; hepsi eski yapı — `/calendar`, `/health`, `/documents`,
> `/announcements?sekme=olustur`; bu koşunun sayfalarında 0).
> **Test kapsamı (Review Focus 2):** Günlük Akış 29 → 29 senaryo (`daily-flow.test.tsx`); Galeri 15 senaryo
> (`gallery.test.tsx`); ilaç, gelişim, mesaj ve taslak sayfa senaryoları kartta yazıldığı gibi silindi. Menü: yönetici
> 22 → 22, öğretmen 16 → 14. e2e: `iletisim` 2 → 2 (öğretmen ↔ veli canlı mesaj adımları kalktı; okul izolasyonu için
> konuşma öğretmenin oturumuyla `send_message` çağrısından açılıyor; ikinci test veli portalını ölçtüğü için kaldı),
> `saglik-kayit` 1 → 1 (ilaç `/health?sekme=ilac`; gelişim adımları kalktı), `sube-dagitimi` 2 → 1, yeni
> `ogretmen-odasi-yonlendirme` 1 (F2'nin dokuz adresi + menü). e2e spec dosyası 31 → 32.
> **Görsel tur (geçici betik, üç rol × iki tema, konsol / sayfa hatası 0):** yönetici ve öğretmen `/daily-flow` ("Günlük
> Akış", sınıf ön seçili, form) ve `/gallery` ("Galeri") açılıyor; F2'nin dokuz adresi iki rolde de tablodaki hedefe
> vardı (`gunluk-akis` → `/daily-flow`, `galeri` → `/gallery`, `ilac` → `/health?sekme=ilac`, `yoklama` → `/attendance`,
> kalanlar → `/`); yönetici menüsünde "Öğretmen Odası" yok, "Günlük Akış" → `/daily-flow`, "Galeri" → `/gallery`
> (Takvim'den önce); öğretmen menüsünde "Öğretmen Odası" ve "Mesajlar" yok. Muhasebe `/daily-flow` ve `/gallery`
> adreslerinde rota korumasıyla Genel Durum'a dönüyor (sayfa içi yetkisiz ekranı vitest'te ölçülü; tarayıcıda ona
> ulaşılmıyor — eski sayfayla aynı davranış).
> **Review Focus 1 (yarım yönlendirme):** kaynakta `portal/teacher` yalnız yönlendirme bileşeni ve rota satırında;
> ek olarak üç tarihçe yorumunda ("`/portal/teacher` … sekmesi": `ilac-kayitlari.tsx`, `gelisim-sekmesi.tsx`,
> `teacher-portal/messages.ts`) — davranış değil, Y4-9 / Y4-11'e devir.
> **İşçilerin karttaki boşlukta verdiği kararlar (raporlarında bildirdiler; itiraz edilebilir):** P2 — yönetici yardım
> kataloğuna "Galeri" konusu eklendi (`yonetici-galeri`); İlaç konusu Sağlık ekranına bağlandı; testler `?sekme=`
> değerlerini `HEALTH_METIN.sekmeler`den okuyor; `ui-tarama.mjs`e `/health?sekme=ilac` rotası eklendi.
> **İşçi kural ihlali (kendi bildirdi):** P3 `e2e/sube-dagitimi.spec.ts` içindeki ikinci testi Edit yerine kısa bir
> betikle kesti. Lider ölçtü: fark yalnız beklenen silmeler (içe aktarım satırları + test bloğu), satır sonu karışması
> yok, `tsc` ve e2e yeşil — geri gönderilmedi.
> **Lider kusurları:** (1) P1 dosya listesinde `teacher-portal/api.ts` "değişir" yazıldı; taslak okuması çıkınca
> dosyada dışa aktarım kalmadığı ölçülmemişti; (2) silinen sayfaya ADIYLA atıf yapan yorumlar kart yazılırken
> aranmamıştı (sekiz izinli dosyada dokuz satır düzeltildi; liste dışı altı dosyada yedi satır kaldı).
> **Kapsam dışı bulgular (düzeltilmedi):** (1) `/gallery` yönetici için sınıf seçilmeden boş açılıyor (yalnız "Sınıf"
> kutusu; yönlendirici ileti ya da ön seçim yok — eski sekmeyle aynı) → Y4-9; (2) `use-okunmamis-rozet.ts` öğretmen için
> hâlâ okunmamış mesaj sorguluyor (rozet kalktı) → Y4-9; (3) `teknik-mimari.md` §9.4 "7 öğe" diyor, sayım 8;
> (4) `e2e/muhasebe.spec.ts` içindeki "Öğretmen Odası" yokluk iddiası anlamını yitirdi; (5) eski sayfaya `teacher.tsx`
> adıyla atıf yapan yedi bayat yorum: `src/routes/announcements/index.tsx` (2), `src/routes/children/detail.tsx`,
> `src/routes/transport/index.tsx`, `tests/features/guardians/use-veliler.test.tsx`,
> `tests/routes/announcements-index.test.tsx`, `tests/routes/transport-soforler.test.tsx` → Y4-11.
> **Dersler:** (1) bir dosyadan dışa aktarım çıkaran kart, dosyada BAŞKA dışa aktarım kalıp kalmadığını ölçer; kalmıyorsa
> dosya "silinir" listesine girer; (2) silinen dosya için tüketici araması simge adına ek olarak DOSYA ADIYLA da yapılır
> (`teacher.tsx`, `routes/portal/teacher`) — yorumlar dahil; (3) arka plan bildirimiyle başlayan turda yeni işçi
> oturumu açılamıyor: sıralı paketler (e2e gibi) kullanıcının iletisiyle başlayan turda açılır.

- [x] 5 satırlık özet → kullanıcı onayı (2026-11-23: "Evet, commit at") → tek commit:
      `feat(yerel): Öğretmen Odası dağıtıldı — Günlük Akış ve Galeri kendi sayfalarında, eski adresler yönleniyor (Y4-6)`

## Sonraki kartlara devirler

- Şube Dağıtımı "öğretmenlerle paylaş" düğmesi + `get_shared_distributions` → Y4-7 (F10).
- Kullanılmayan Mesajlar / Gelişim bileşenleri, sekme çubuğu, galeri bileşenlerinin `features/media`ya taşınması,
  `features/teacher-portal` klasörünün dağıtılması, öğretmen yardım kataloğu → Y4-9.
- Aşama planı Review Focus 1'deki "kaynakta `portal/teacher` 0" ölçütü bu koşuda sağlanır (yönlendirme tablosu hariç).
- `/gallery` yönetici için sınıf seçilmeden boş açılıyor; `use-okunmamis-rozet.ts` öğretmen sorgusu → Y4-9.
- Liste dışı altı dosyadaki yedi bayat `teacher.tsx` yorumu, üç tarihçe yorumu, `e2e/muhasebe.spec.ts` "Öğretmen Odası"
  yokluk iddiası, `teknik-mimari.md` §9.4 öğe sayısı → Y4-11.
