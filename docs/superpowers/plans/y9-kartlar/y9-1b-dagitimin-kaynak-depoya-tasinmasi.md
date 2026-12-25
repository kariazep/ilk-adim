# Y9-1b — Dağıtımın kaynak depoya taşınması (ek kart)

> **DURUM:** ONAYLI (kullanıcı onayı 2026-12-24: "Hepsi (a), onaylıyorum" — **K-Y9-24 = (a), K-Y9-25 = (a), K-Y9-26 = (a),
> K-Y9-27 = (a)**). Koşu sürüyor. Yazım 2026-12-24, HEAD `e785182b`. Kullanıcı talebi 2026-12-24: "sürümleri kariazep/ilk-adim
> deposundan dağıtma işlemini yapsak daha iyi olmaz mı? Diğer işlere sonradan devam ederiz".
> Aşama planı: `docs/superpowers/plans/2026-12-23-y9-gorunum-ve-saglamlastirma-plani.md`. Bu kart planın kapsam süzmesinin
> (K-Y9-1) dışında, kullanıcının istediği ek iştir (emsal: Y8-7b, Y8-8b). Yürütme: CLAUDE.md "Çalışma düzeni" — lider kartı
> ve denetimi yazar, kodu yalnız işçi oturumları yazar.

**Amaç:** Programın güncellemeleri ve kurulum dosyaları ayrı dağıtım deposundan değil, kaynak deponun kendi "Releases"
(sürümler) sayfasından dağıtılır. Yayım hattının adımları, taslak kuralı ve "Publish release" düğmesine yalnız kullanıcının
basması değişmez.

**Terimler:** *taslak sürüm* — GitHub'da hazırlanmış ama yayımlanmamış sürüm kaydı; kurulu programlar görmez. *İş akışının
kendi jetonu* — GitHub'ın her koşu için ürettiği, koşu bitince geçersiz olan erişim anahtarı. *Kişisel jeton* — hesap
sahibinin elle ürettiği, 90 gün yaşayan erişim anahtarı (bugünkü `DAGITIM_JETONU`).

## Kanıt (lider ölçümü, 2026-12-24, HEAD `e785182b`)

| # | Bulgu | Kanıt |
|---|---|---|
| 1 | Ayrı depo kararı kaynak özelken alındı; gerekçe ortadan kalktı | Tasarım belgesi madde 12 (K-YW-6, 2026-11-08): "herkese açık ayrı depo (yalnız kurulum dosyaları)". Depo adı K-Y8-23 (2026-12-18). Kaynak 2026-12-21'de herkese açıldı (K-Y8-34). Gerekçe cümlesi kayıtta açık yazılı değil; "kaynak özeldi, jeton programa gömülemezdi" liderin tarihlerden çıkarımıdır |
| 2 | Adres üründe tek sabitten gelir | `apps/desktop/src/cekirdek/guncelleme/depo.ts` `GUNCELLEME_DEPOSU`. Bilgi grafiği: sabiti dört dosya ithal eder — `src/ana/kurallar/erisim.ts`, `arac/yayim.ts`, `tests/paket-yerlesim-bekcisi.test.ts`, `tests/yayim-araci.test.ts` |
| 3 | Aynı değer paketleyici ayarında ikinci kez yazılı | `apps/desktop/electron-builder.yml` `publish` bloğu (`owner`, `repo`); eşitliği `tests/paket-yerlesim-bekcisi.test.ts` ölçer |
| 4 | Ağ izin kuralı adresi sabitten türetir ve sonu eğik çizgili önekle karşılaştırır | `erisim.ts` `GUNCELLEME_DEPO_KOKU`, `guncellemeIstegiKarari`. Yeni önek `…/kariazep/ilk-adim/` olur; eski deponun adresi (`…/ilk-adim-kurulum/…`) bu önekle başlamaz, yani kendiliğinden engellenir |
| 5 | Depo adı üç test dosyasında düz metin olarak geçer | `tests/kural-erisim.test.ts` (13 yer), `tests/guncelleyici.test.ts` (2), `tests/guncelleme-yonetici.test.ts` (1). `apps/web` altında hiç geçmez |
| 6 | Yayım aracı taslağı hedef commit vermeden açar | `arac/yayim.ts` `taslak`: `gh release create v<sürüm> … --repo … --draft`; `--target` yok. Bugün etiket dağıtım deposunun tanıtım dosyasına düşüyor (anlamsız ama zararsız). Kaynak depoda hedef verilmezse etiket, yayım anında `dev` dalının o günkü ucuna düşer: derlenen commit'e değil |
| 7 | Yayım akışı kişisel jetonu iki adımda kullanır; bekçi iş akışının kendi jetonunu yasaklar | `.github/workflows/yayim.yml`: `GH_TOKEN: ${{ secrets.DAGITIM_JETONU }}` `Ön denetim` ve `Taslak sürüm` adımlarında; üstte `permissions: contents: read`. `tests/yayim-bekcisi.test.ts`: `izin` kuralı (tek izin bloğu), `YASAKLAR` listesinde `GITHUB_TOKEN` ve `github.token`, `JETON_SATIRI` |
| 8 | Sürüm etiketi hiçbir iş akışını başlatmaz | `yayim.yml` tetikleyicisi: `main` dalı ve `deneme-*` etiketi. `saas-ci.yml`: `dev` dalına push ve çekme isteği. `v<sürüm>` etiketi ikisine de uymaz |
| 9 | Güncelleme kütüphanesi son sürümü depodaki etiketlerden değil, yayımlanmış son sürüm kaydından seçer | `node_modules/electron-updater` 6.8.12 `GitHubProvider.getLatestVersion`: `allowPrerelease` kapalıyken `getLatestTagName` (`/releases/latest`). Üründe kapalı: `src/ana/guncelleyici.ts` (`allowPrerelease = false`, `allowDowngrade = false`). Kaynak depodaki `deneme-0.9.0` ve `deneme-0.9.1` etiketleri seçimi etkilemez |
| 10 | Gerçek adres ölçümü iki yönde koşabiliyor | `apps/desktop/README.md` "K-24 gerçek adresten güncelleme": hedef tabana eşitse "güncel" yönü, büyükse indirme ve kurulum yönü. Y8-10'da ikisi de geçti (236 sn, 350 sn) |
| 11 | Y9 planı `deneme-0.9.2` etiketini Y9-3'e ayırmıştı | Aşama planı K-Y9-4 (a): Y9-3 sonunda ara gönderim ve `deneme-0.9.2` taslağı |
| 12 | Bugünkü sürüm 0.9.1; kaynak depoda iki etiket var, sürüm kaydı yok | `apps/desktop/package.json`; `git ls-remote --tags origin`: `deneme-0.9.0`, `deneme-0.9.1` |
| 13 | Belgelerde eski depo adı | `docs/runbooks/yayimlama.md` (9 yer; "Jetonun yenilenmesi" ve "Dağıtım deposu bir kez açılır" bölümleri dahil), `teknik-mimari.md` (4: §12.5'te iki, §21.20 ve §21.22'de birer; jeton adı ayrıca §12.5'te üç yerde), `CLAUDE.md` (3), `README.md` (1), `apps/desktop/README.md` (1), `docs/runbooks/kurulum.md` (1), `docs/runbooks/yedek-ve-geri-yukleme.md` (1) |

**Çıkarımlar.** (1) Taşıma teknik olarak küçük: bir sabit, bir ayar satırı, yayım aracı ve akışı, testler, belgeler.
(2) İki yerde gerçek tasarım kararı var: etiketin hedefi (Kanıt 6) ve jeton (Kanıt 7). (3) Yeni adres ancak orada
yayımlanmış bir sürümle ölçülebilir; yayım geri alınamaz. (4) Okula kurulmuş program yok (0.9.0 ve 0.9.1 deneme sürümüdür):
köprü sürümü gerekmez. Teslimden sonra taşımak köprü isterdi; pencere şimdi açık.

## Kullanıcı kararları

- **K-Y9-24 — Sürümler kaynak depodan dağıtılsın mı?** K-YW-6'daki "ayrı depo" ve K-Y8-23'ün yerine geçer.
  (a) **Önerilen (talebin) — evet:** güncelleme adresi `kariazep/ilk-adim` olur. (b) Vazgeç; kart geri çekilir.
- **K-Y9-25 — Hat sürümü hangi jetonla açsın?**
  (a) **Önerilen — iş akışının kendi jetonu.** Koşu bitince geçersizdir; saklanacak, 90 günde yenilenecek gizli değer
  kalmaz. Yazma izni yalnız taslağı açan `taslak` işine verilir; kurucuyu derleyen iş salt okur (bugünden dar: bugün
  derleme işi de yazabilen jetonu görüyor). Bedeli: `taslak` işi o birkaç dakika boyunca kaynak deponun içeriğine
  yazabilir (GitHub "yalnız sürüm kaydı" diye daha dar bir izin sunmuyor). O işte paket kurulmaz; yalnız özetle
  sabitlenmiş üç eylem ve kendi aracımız koşar.
  (b) Kişisel jeton kalır, kaynak depoya yeniden kapsamlanır. Akış ve bekçisi değişmez; ama kaynak depoya yazabilen,
  90 gün yaşayan bir gizli değer saklanır ve yenilenir.
- **K-Y9-26 — Yeni adres şimdi ölçülsün mü?** Ölçüm için kaynak depoda bir sürüm yayımlanmalıdır.
  (a) **Önerilen — evet:** `0.9.2` deneme sürümü ("okullara dağıtılmaz" notuyla) yayımlanır; gerçek adresten güncelleme
  iki yönde ölçülür. Tek yayım yeter (aşağıda K-Y9-31). Yayım herkese görünür ve geri alınamaz.
  (b) Hayır: taslak açılır ama yayımlanmaz; ölçüm Y9-6'ya kalır. Yeni adresin çalıştığı o güne dek kanıtsız kalır.
- **K-Y9-27 — Eski dağıtım deposu (`kariazep/ilk-adim-kurulum`) ne olsun?**
  (a) **Önerilen — tanıtım dosyasına "sürümler taşındı" notu, sonra arşiv** (salt okunur; `v0.9.0` ve `v0.9.1`
  indirilebilir kalır, K-Y8-49 korunur). (b) Olduğu gibi kalsın. (c) Silinsin — önerilmez: kayıtlardaki bağlantılar kopar.

## Lider kararları (itiraz yoksa bağlayıcı)

- **K-Y9-28 — Sürüm etiketi derlenen commit'e bağlanır.** Yayım aracı taslağı `--target <GITHUB_SHA>` ile açar.
  `GITHUB_SHA` yoksa ya da 40 haneli onaltılık değilse `taslak` komutu `YAYIM_HATA commit-yok` ile durur; `gh release
  create` çağrılmaz. Böylece `v<sürüm>` etiketi kurucunun üretildiği kaynağı gösterir.
- **K-Y9-29 — İzin ve jeton düzeni (K-Y9-25 (a) ise).** `yayim.yml`: üstteki `permissions: contents: read` kalır;
  `taslak` işine `permissions: contents: write` eklenir; `derleme` işi izin bloğu taşımaz. Jeton satırı iki adımda da
  `GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}` olur; `github.token` yazımı yasak kalır (tek yazım). Öbür kurallar (tetikleyici,
  iki iş, adım sırası, `taslak` işinde paket yöneticisi yok, eylem özetleri) değişmez.
- **K-Y9-30 — Ön denetim taslakları görmez.** `derleme` işinin salt okur jetonu yalnız yayımlanmış sürümleri listeler.
  Aynı sürümün yayımlanmış kaydı varsa hat yine derlemeden önce `surum-var` ile durur; aynı sürümün *taslağı* varsa
  `taslak` işinde (derlemeden sonra) `surum-var` ile durur ve var olana dokunmaz. Bedeli boşa giden bir derleme.
- **K-Y9-31 — Tek yayımla iki yön.** Lider, P1 kabul edildikten sonra ve sürüm yükseltilmeden önce yerelde bir taban
  kurucu üretir: sürüm 0.9.1, adres yeni (`npm run paket-hazirla`, `npm run paket`; yalnız sanal makine içindir, dağıtılmaz,
  `apps/desktop/.bin/taban/` altında saklanır). Ölçüm: taban 0.9.1 (yeni adres) → hedef 0.9.2 (indirme ve kurulum yönü);
  taban 0.9.2 (hattın kurucusu) → hedef 0.9.2 ("güncel" yönü).
- **K-Y9-32 — Köprü sürümü yok.** Eski adrese bakan 0.9.0 ve 0.9.1 yalnız sanal makinede kuruldu; eski depoya yeni
  sürüm yüklenmez.
- **K-Y9-33 — Paketler sırayla koşar.** P1 biter, lider ölçer ve taban kurucuyu üretir, sonra P2 açılır (P2 sürümü
  yükseltir; taban ondan önce üretilmelidir).
- **K-Y9-34 — Y9-3'ün deneme etiketi kayar.** Bu kart `0.9.2`yi kullanır; aşama planındaki K-Y9-4 etiketi o gün boş olan
  bir sonraki sürüm olur (bugünkü görünüşle `deneme-0.9.3`). Aşama planını kapanışta lider günceller.
- **K-Y9-35 — Ara gönderim.** Bu kart aşama ortasında bir `dev` gönderimi ve bir etiket ister (K-Y9-4 emsali); her biri
  için ayrı açık onay alınır. Aynı gönderim Y9-1'in beklediği `ci` kanıtını da verir (K-Y9-22).

## Paketler

Ortak kurallar: işçi yalnız listedeki dosyalara dokunur; commit atmaz, dal değiştirmez, göndermez; `npm install`,
`npm run build` ve tam e2e koşmaz; depo dosyalarını yalnız Edit aracıyla değiştirir; yoruma satır numarası yazmaz; gizli
değer hiçbir çıktıya yazılmaz. Rapor: değişen dosyaların tam listesi ve her kabul ölçütü için komut + çıktı özeti.

### P1 — Adres, ağ kuralı, yayım aracı ve akışı (işçi: Opus 5.6, efor `high`)

**Dosyalar (tam liste, hepsi `apps/desktop` altında, sonuncusu hariç):**
`src/cekirdek/guncelleme/depo.ts` · `electron-builder.yml` · `src/ana/kurallar/erisim.ts` (yalnız yorum, gerekirse) ·
`arac/yayim.ts` · `arac/yayim-kurallari.ts` (gerekirse) · `tests/kural-erisim.test.ts` · `tests/guncelleyici.test.ts` ·
`tests/guncelleme-yonetici.test.ts` · `tests/yayim-araci.test.ts` · `tests/yayim-bekcisi.test.ts` ·
`.github/workflows/yayim.yml`

**İş (önce testler, KIRMIZI görülür; sonra kod):**

1. Testler yeni adrese çevrilir ve şu iddialar eklenir:
   - `kural-erisim`: `https://github.com/kariazep/ilk-adim/releases/latest` → `izin`. `engel` listesine: eski adres
     (`…/kariazep/ilk-adim-kurulum/releases/latest`), `…/kariazep/ilk-adim-sahte/releases/latest`, sonu eğik çizgisiz
     `…/kariazep/ilk-adim`. Var olan öbür `engel` örnekleri yeni adla korunur.
   - `yayim-araci`: `taslak` komutunda `gh release create` argümanları `--target` ve hemen ardından verilen `GITHUB_SHA`
     değerini taşır; `GITHUB_SHA` tanımsızken ve 40 haneli olmayan değerde çıkış 1, son satır `YAYIM_HATA commit-yok`,
     `release create` hiç çağrılmaz.
   - `yayim-bekcisi`: K-Y9-29'un kuralları. Bozulmuş örnekler: `derleme` işine izin bloğu eklenir → kırmızı; `taslak`
     işinin izni kalkar → kırmızı; `taslak` iznine ikinci hak eklenir → kırmızı; üstteki izin `write` olur → kırmızı;
     jeton `github.token` yazımıyla verilir → kırmızı; başka gizli değer okunur → kırmızı.
2. `GUNCELLEME_DEPOSU.depo` = `'ilk-adim'`; `electron-builder.yml` `publish.repo` = `ilk-adim`; iki dosyanın yorumu yeni
   duruma göre yazılır ("içinde yalnız kurucu dosyaları durur" cümlesi artık doğru değildir).
3. `arac/yayim.ts`: K-Y9-28 (`--target`, `commit-yok`); baş yorum ve `surumleriOku` yorumu K-Y9-30'a göre düzeltilir.
4. `yayim.yml`: K-Y9-29; baş yorumdaki "dağıtım deposu" ve "dağıtım jetonu" anlatımı yeni duruma göre yazılır.

**Kabul ölçütleri (`apps/desktop` içinde):**

| # | Komut | Beklenen |
|---|---|---|
| P1-1 | `npm run typecheck` | hata 0 |
| P1-2 | `npm run lint` | hata 0, uyarı 0 |
| P1-3 | `npx vitest run tests/kural-erisim.test.ts tests/guncelleyici.test.ts tests/guncelleme-yonetici.test.ts tests/paket-yerlesim-bekcisi.test.ts tests/yayim-araci.test.ts tests/yayim-bekcisi.test.ts` | 6 dosya geçer, düşen 0, atlanan 0 |
| P1-4 | depo kökünde `git grep -n "ilk-adim-kurulum" -- apps/desktop/src apps/desktop/arac apps/desktop/tests apps/desktop/electron-builder.yml apps/web .github` | yalnız `apps/desktop/tests/kural-erisim.test.ts` satırları; her biri `engel` listesindedir |
| P1-5 | depo kökünde `git grep -n "DAGITIM_JETONU" -- apps/desktop/src apps/desktop/arac apps/desktop/tests apps/web .github` | 0 satır |
| P1-6 | depo kökünde `git diff --name-only` | yalnız yukarıdaki dosyalar |
| P1-7 | Rapor: 1. adımdan sonra, kod değişmeden önce P1-3 komutunun çıktısı | yeni iddialar KIRMIZI (düşen test adları yazılır) |

### P2 — Belgeler ve sürüm 0.9.2 (işçi: Opus 5.6, efor `medium`; P1 kabulünden ve taban kurucudan sonra)

**Dosyalar (tam liste):** `README.md` · `apps/desktop/README.md` · `docs/runbooks/yayimlama.md` ·
`docs/runbooks/kurulum.md` · `docs/runbooks/yedek-ve-geri-yukleme.md` · `teknik-mimari.md` (yalnız §12.5 "`yayim.yml` — yayım hattı",
§21.20 "Güncelleme" ve §21.22 "Y8 kabul turu"; §19 liderindir, dokunulmaz) · `apps/desktop/package.json` (yalnız `version`) ·
`apps/desktop/package-lock.json` · `apps/desktop/surum-notlari.md`

**İş:**

1. Belgelerde dağıtım yeri kaynak deponun sürümler sayfası olarak anlatılır; bağlantılar
   `https://github.com/kariazep/ilk-adim/releases` olur; `gh` komutlarında `--repo kariazep/ilk-adim` yazılır.
2. `yayimlama.md`: "Jetonun yenilenmesi" ve "Dağıtım deposu bir kez açılır" bölümleri silinir (bu kartın onayı silme
   iznidir); "Hattın kendi korumaları" K-Y9-29 ve K-Y9-30'a göre yazılır; sürüm etiketinin derlenen commit'i gösterdiği
   eklenir. Rehberdeki her düğme ve ekran adı kaynaktaki metinle aynen yazılır.
3. Eski depo yalnız tarihçe olarak anılır ve o satırda "eski dağıtım deposu" ifadesi geçer.
4. Sürüm: `apps/desktop` içinde `npm version 0.9.2 --no-git-tag-version` (yalnız `package.json` ve `package-lock.json`
   sürüm alanlarını yazar; bu kartta izinlidir). `surum-notlari.md` başına:
   `## 0.9.2` — "Deneme sürümü. Güncellemelerin yeni adresten alınması denemesi için hazırlandı; okullara dağıtılmaz."

**Kabul ölçütleri:**

| # | Komut | Beklenen |
|---|---|---|
| P2-1 | depo kökünde `git grep -n "ilk-adim-kurulum" -- README.md apps/desktop/README.md docs/runbooks teknik-mimari.md` | kalan her satır "eski dağıtım deposu" ifadesini taşır (§19 satırları hariç) |
| P2-2 | depo kökünde `git grep -n "DAGITIM_JETONU" -- README.md apps/desktop/README.md docs/runbooks teknik-mimari.md` | yalnız `teknik-mimari.md` §19 satırı kalır; başka satır 0 |
| P2-3 | depo kökünde `node .claude/araclar/rehber-etiket-denetle.mjs` | son satır `ETIKET_DENETIM bulunmayan=0` |
| P2-4 | `apps/web` içinde `npx vitest run tests/satir-atif-bekcisi.test.ts tests/acik-depo-bekcisi.test.ts tests/yerel-anlatim-bekcisi.test.ts` | 3 dosya geçer, düşen 0 |
| P2-5 | `apps/desktop` içinde `node -p "require('./package.json').version"` | `0.9.2` |
| P2-6 | depo kökünde `git diff --stat -- apps/desktop/package-lock.json` | 2 ekleme, 2 silme |
| P2-7 | `apps/desktop` içinde `npm run typecheck` ve `npx vitest run tests/yayim-araci.test.ts tests/paket-yerlesim-bekcisi.test.ts` | hata 0; düşen 0 |

## Lider adımları (sıra bağlayıcı)

1. **P1 denetimi:** `git diff` okunur, P1-1 … P1-7 lider eliyle ölçülür.
2. **Taban kurucu (K-Y9-31):** `apps/web` içinde `npm run build`; `apps/desktop` içinde `npm run derle`,
   `npm run paket-hazirla`, `npm run paket`; `IlkAdim-Kurulum-0.9.1.exe` `.bin/taban/` altına kopyalanır. Kurucu bu
   bilgisayarda çalıştırılmaz.
3. **P2 denetimi:** P2-1 … P2-7.
4. **Tam kapılar (işçiler boştayken):** `apps/web` — `npx tsc --noEmit`, `npm run lint`, `npx vitest run`,
   `npm run build`. `apps/desktop` — `npm run typecheck`, `npm run lint`, `npx vitest run` (beklenen: 108 dosya, düşen 0,
   atlanan 0; test sayısı yeni iddialar kadar artar), `npm run e2e`, `npm run duman`. SQL değişmediği için gömülü pgTAP
   koşulmaz. Sonra `graphify update .`.
5. **Commit** (onayınla, tek commit) → **`dev` gönderimi** (ayrı onayınla; önce `git log --format=%ae origin/dev..dev`
   okunur) → `ci` koşusu okunur.
6. **`deneme-0.9.2` etiketi** (ayrı onayınla) → `yayim` koşusu okunur. Beklenen: iki iş yeşil, son satır
   `YAYIM_OK surum=0.9.2 taslak=true varlik=3`, kaynak depoda taslak `v0.9.2`.
7. **Kabul turu:** taslağın kurucusu `.bin\paket` altına indirilir; `vm-kabul.ps1 -Senaryo hepsi` (yaklaşık 130 dakika;
   başlamadan haber verilir; 22:45 – 00:00 arasında başlatılmaz). Beklenen: 23 senaryo geçer, `durum=Off
   kontrolNoktalari=temiz`.
8. **Yayım (K-Y9-26 (a) ise):** "Publish release" düğmesine yalnız sen basarsın. Sonra ölçülür:
   `git ls-remote --tags origin v0.9.2` çıktısındaki commit = etiketlenen `deneme-0.9.2` commit'i (K-Y9-28);
   `gh run list` içinde yayımdan sonra başlamış koşu 0 (Kanıt 8).
9. **K-24, iki koşu:** `-TabanKurucu …\.bin\taban\IlkAdim-Kurulum-0.9.1.exe -HedefSurum 0.9.2` ve
   `-TabanKurucu …\.bin\paket\IlkAdim-Kurulum-0.9.2.exe -HedefSurum 0.9.2`. Beklenen: ikisi de geçer;
   `reddedilen-istek-yok` 0; ilkinde `acilis-surumu` 0.9.2.
10. **Kullanıcı adımları 🔒 (hat yeşil görüldükten sonra):** `DAGITIM_JETONU` gizli değerinin ve kişisel jetonun
    silinmesi; eski deponun tanıtım dosyasına not ve arşiv (K-Y9-27). Adımlar o gün tam yollarıyla yazılır.
11. **Kapanış belgeleri (lider):** `CLAUDE.md` (aşağıdaki kural değişiklikleri), `teknik-mimari.md` §19 satırı, aşama
    planı (ek kart satırı, K-Y9-34), bu kartın koşu kaydı, hafıza. Onayınla commit.

**Kabul turu bir ürün kusuru bulursa** lider durur ve kanıtıyla sana taşır (Y8-10 kuralı).

## CLAUDE.md'de değişecek kurallar (bu kartın onayıyla, kapanışta)

- "Ürün" ve geçiş bölümü: güncelleme adresi "GitHub'daki dağıtım deposu `kariazep/ilk-adim-kurulum`" yerine "kaynak
  deponun sürümler sayfası (`kariazep/ilk-adim`)".
- "Süreç: push/deploy" yayım hattı maddesi: taslak kaynak depoda açılır; sürüm etiketi derlenen commit'i gösterir.
- Ajan kuralı: "dağıtım deposuna yazmaz" yerine "sürüm kaydı açmaz, değiştirmez, silmez; yayımlamaz" (anlam aynı, yer
  değişti).
- "Hesap/altyapı durumu": `DAGITIM_JETONU` ve 90 günlük yenileme kalkar; eski dağıtım deposu arşiv olarak anılır.

## Gözden geçirme odağı

| # | Tehlike | Ölçüldüğü yer |
|---|---|---|
| 1 | Etiket yanlış commit'e düşer | P1 `yayim-araci` testi; lider adımı 8 |
| 2 | Eski adres izinli kalır | P1 `kural-erisim` testi |
| 3 | İşe verilen yazma izni koşucuda geçmez (depo ayarı) | Lider adımı 6: hat `yukleme-hatasi` ile durursa lider teşhis eder; ayar senin adımın olur |
| 4 | Sürüm etiketi bir iş akışını başlatır | Lider adımı 8 (`gh run list`) |
| 5 | Kaynak depodaki `deneme-*` etiketleri güncelleyiciyi şaşırtır | Kanıt 9 (kod okundu); lider adımı 9 gerçek adreste ölçer |
| 6 | Aynı sürümün taslağı varken hat var olana dokunur | Var olan `yayim-araci` testi (`surum-var`); K-Y9-30 |

## Geri dönüş

- Gönderimden önce: commit geri alınır (`git revert`); başka iz kalmaz.
- Taslaktan sonra, yayımdan önce: taslak ve `deneme-0.9.2` etiketi onayınla silinir; commit geri alınır.
- Yayımdan sonra: `v0.9.2` herkese görünmüştür, geri alınmış sayılmaz. Eski düzene dönüş yeni bir sürüm numarasıyla
  yapılır; bu ayrı kart ve ayrı onay ister.

## Kapsam dışı

- Dal koruması ya da kural kümesi (kaynak depoya doğrudan yazmayı kısıtlayan GitHub ayarı): `taslak` işinin yazma izni
  nedeniyle değerlendirmeye değer; ayrı karar.
- `main` dalı ve asıl sürüm: teslime dek açılmaz (K-YW-52), değişmez.
- Y9-2 … Y9-6: bu kart kapanınca kaldığı yerden sürer.

## Koşu kaydı

- **2026-12-24 — yazım.** Kanıt 1 … 13 ölçüldü. Kart onaya sunuldu. Kod değişmedi, oturum açılmadı.
- **2026-12-24 — onay ve açılış.** Kullanıcı: "Hepsi (a), onaylıyorum" (K-Y9-24 … K-Y9-27 = (a)). Lider kimliği
  `claude-fable-5-2`, efor `high`, ana klasör. P1 işçisi açıldı (`claude-opus-5-6`, efor `high`; açılıştan sonra
  doğrulandı). Yerel `dev` = `e785182b`, uzak `dev`in 3 commit önünde.
- **2026-12-24 — P1 KABUL (lider ölçümü).** 11 dosya, 151 ekleme / 64 silme; dosya listesi paketle birebir. P1-1 tür
  denetimi çıkış 0 · P1-2 lint çıkış 0 · P1-3 6 dosya / 261 test geçti, düşen 0, atlanan 0 · P1-4 tek satır
  (`kural-erisim` testinin `engel` listesindeki eski adres) · P1-5 0 satır · P1-6 uygun · P1-7 lider yeniden üretti: altı
  ürün dosyası geçici olarak eski hâline alındı (`git stash`), aynı komut `4 dosya düştü, 27 test düştü` verdi (işçinin
  sayısıyla aynı), değişiklik geri kondu. Sürüm 0.9.1 kaldı. İşçinin tasarım kararları: `commit-yok` denetimi `taslak`ta
  başvuru ve not denetiminden hemen sonra, varlık denetiminden önce; kalıp `yayim.ts` `COMMIT_OZETI`; bekçide izin kuralı
  üç koda ayrıldı (`izin`, `izin:derleme`, `izin:taslak`) ve brief'te olmayan iki bozulmuş örnek eklendi (derlemede
  adımlardan sonra izin bloğu; `permissions: write-all`).
  **Gözden geçirme odağına ek (7):** iş akışının kendi jetonu, hedef commit'in iş akışı dosyaları varsayılan daldakinden
  farklıysa sürüm kaydını reddedebilir (işçinin emin olmadığı nokta; kod okumayla ölçülemez). Deneme etiketi `dev`deki
  commit'e atıldığı için bu koşuda beklenmez; lider adımı 6'da ölçülür, `main` yolu için teslimde yeniden ölçülür.
  **Kapsam dışı bulgular (P1 işçisi):** `apps/web/tests/bulut-bekcisi.test.ts` `IZINLI_SUNUCULAR` yorumunda "dağıtım
  deposunun adresleri" sözü kaldı (yalnız yorum; hiçbir paketin listesinde değil) · `yayim-araci` testinin iki örneği
  `on-denetim`e taslak kaydı gösteriyor (araç davranışı için doğru; gerçek koşuda salt okur jeton taslağı görmez) ·
  `apps/desktop/README.md` hata adları listesine `commit-yok` eklenmeli (P2 brief'ine yazıldı).
- **2026-12-24 — taban kurucu (K-Y9-31).** Sürüm yükselmeden önce yerelde paketlendi: `apps/web` `npm run build` çıkış 0;
  `apps/desktop` `npm run derle` (`EF_DERLE dosya=35 program=15`), `npm run paket-hazirla`
  (`PAKET_OK dosya=1579 mb=142.6 disBagimlilik=0`), `npm run paket` çıkış 0. Kurucu `IlkAdim-Kurulum-0.9.1.exe`
  `apps/desktop/.bin/taban/` altına kondu (git'e girmez). Açılmış paketin `resources\app-update.yml` dosyası
  `owner: kariazep`, `repo: ilk-adim` diyor: taban kurucu 0.9.1 sürümüdür ve yeni adrese bakar. Eski adresli yerel 0.9.1
  kurucusu paketlemeden önce `apps/desktop/.bin/paket-eski-adres/` altına yedeklendi (iki dosyanın özeti farklı). Kurucu bu
  bilgisayarda çalıştırılmadı.
- **2026-12-24 — P2 açılışı bekliyor.** Paketleme bitince gelen tur kullanıcı mesajı değil, arka plan bildirimiydi; uygulama
  bu turda oturum açmayı reddetti (`start_session` yalnız kullanıcı mesajıyla başlayan turda çalışır). P2 işçisi kullanıcının
  bir sonraki mesajında açılır.
- **2026-12-24 — P2 açıldı; dosya listesine ek (kullanıcı onayı: "Yorumu da ekle").** P2'nin dosya listesine
  `apps/web/tests/bulut-bekcisi.test.ts` eklendi: yalnız `IZINLI_SUNUCULAR` içindeki `github.com` satırının üstündeki yorum
  yeni duruma çevrilir; kod, liste ve iddia değişmez. Kabul ölçütlerine ek: P2-4 dört dosya koşar (`bulut-bekcisi` dahil),
  P2-9 `git diff -- apps/web/tests/bulut-bekcisi.test.ts` yalnız bir yorum satırı gösterir (1 ekleme, 1 silme). İşçi
  `claude-opus-5-6`, efor `medium`.
- **2026-12-24 — P2 lider ölçümü (içerik).** 10 dosya; toplam değişiklik P1 ile birlikte 21 dosya, 277 ekleme / 200 silme.
  P2-1: eski depo adı dört satırda kaldı (`apps/desktop/README.md` 1, `yayimlama.md` 1, `teknik-mimari.md` 2), dördünde de
  "eski dağıtım deposu" ifadesi var · P2-2: eski jeton adı yalnız `teknik-mimari.md` §19 satırında · P2-3:
  `ETIKET_DENETIM bulunmayan=0` (`OZET dosya=6 etiket=125`) · P2-5: `0.9.2` · P2-6: kilit dosyasında 2 ekleme, 2 silme ·
  P2-8: dosya listesi uygun · P2-9: `bulut-bekcisi` testinde tek yorum satırı. `teknik-mimari.md` değişiklikleri §12.5,
  §21.20 ve §21.22 içinde; §19'a dokunulmamış. P2-4 ve P2-7 tam kapılarla birlikte ölçülür.
  İşçinin brief'te adı geçmeyen iki değişikliği (ikisi de `yayimlama.md`, kabul edildi): "Yayımdan önce" 4. maddedeki
  `gh secret list` adımı kalktı (yalnız eski jetonu denetliyordu); "bugün `0.9.0`" yazısı "bugün `0.9.2`" oldu.
  **Kapsam dışı bulgular (P2 işçisi ve lider; dokunulmadı):**
  (1) `docs/runbooks/yayimlama.md` Y8-8 döneminden kalma cümleler taşıyor: "Deneme taslağı Y8-10'a dek taslak olarak kalır,
  yayımlanmaz ve silinmez", "Deneme taslağı yayımlanmaz; düğme asıl sürüm içindir", "Bu kartta yalnız K-1 senaryosu",
  "On yedi senaryoluk tam tur Y8-10 aşamasında koşar". Bunlar Y8-10'dan beri bayattır (iki deneme sürümü yayımlandı, tur
  yirmi üç senaryo) ve K-Y9-26 ile çelişir (0.9.2 deneme sürümü yayımlanacak). Düzeltme kullanıcıya soruldu.
  (2) `teknik-mimari.md` §12.5, onay isteyen GitHub ortamının alınmama gerekçesini "özel depoda ücretsiz planda yok" diye
  yazıyor; depo artık herkese açık, gerekçe geçersiz. Ortamı almak ayrı karardır (dal korumasıyla birlikte, kapsam dışı).
  (3) `README.en.md` silinmiş `saas-deploy.yml` akışını anlatıyor (web dönemi; Y9-1b ile ilgisiz).
  (4) `docs/runbooks/yedek-ve-geri-yukleme.md` "önceki sürümü sürümler sayfasından indirin" der; 0.9.0 ve 0.9.1 yeni sayfada
  yoktur (okullara dağıtılmadıkları için bugün etkisi yok; ilk asıl sürümden sonra kendiliğinden doğru olur).
  (5) Kökteki `README.md` bu bilgisayarın çalışma kopyasında CRLF satır sonludur (339 satır; depodaki kayıt LF). Fark
  dökümü tek satır gösterir, commit LF yazar (`.gitattributes`); yalnız yerel kopyanın durumu, depoyu etkilemez.
- **2026-12-24 — P2'ye ek iş (kullanıcı onayı: "Rehberi düzelt").** Bulgu (1) aynı işçiye gönderildi: yalnız
  `docs/runbooks/yayimlama.md`; beş yer (deneme taslağının yayımlanabilmesi, asıl sürümün teslimin işi olması, tam turun
  yirmi üç senaryo ve `-Senaryo hepsi` olması, düğmenin deneme sürümü için de geçerli olması, "Y8-10'a dek silinmez"
  cümlesinin kalkması). Ek ölçütler E-1 … E-5 (bayat sözler 0 satır; `Senaryo hepsi` en az 1; üç belge bekçisi geçer;
  `ETIKET_DENETIM bulunmayan=0`; dosya kümesi değişmez). Dosya listesi değişmedi.
- **2026-12-24 — rehber eki KABUL (lider ölçümü).** E-1: 0 satır · E-2: 1 · E-4: `ETIKET_DENETIM bulunmayan=0` · E-5: 21
  dosya, küme aynı · E-3 tam kapılardan sonra lider eliyle yeniden koşulur (işçi: 3 dosya, 133 test geçti). Turun başarı
  satırı kaynakla karşılaştırıldı: `apps/desktop/arac/vm/vm-kabul.ps1` son satırı
  `KABUL senaryo=<ad> sonuc=<gecti|kaldi> sureSn=<n>` yazar; rehberdeki `KABUL senaryo=hepsi sonuc=gecti sureSn=…` buna uyar.
  **Teslime girdi (işçinin bulgusu; dokunulmadı):** rehberin "Ne zaman kullanılır" ve "Deneme sürümü" bölümleri deneme
  sürümü için "okullara dağıtılmaz" / "okullara gitmez" der. Bugün doğrudur (okulda kurulu program yok). Teslimden sonra
  yayımlanan bir deneme sürümünü kurulu programlar da indirir; bu iki cümle ve deneme sürümü düzeni teslimde (Y10) yeniden
  yazılır. Rehber tam turun ön hazırlığını (deneme kurucuları) anlatmaz; tur liderin adımıdır, `apps/desktop/README.md`de
  yazılıdır.
- **2026-12-24 / 25 — tam kapılar (lider koşusu; sürüm 0.9.2 ile).** İki koşu yapıldı.
  **Birinci koşu (22:59 – 00:10) KIRMIZI; neden liderin koşu düzenidir, ürün değil.** Geçenler: web tür denetimi, lint,
  `vitest` (412 dosya / 7 524 test), derleme; masaüstü `npm run typecheck` ve `npm run lint`. Düşenler:
  (a) masaüstü `vitest` 5 düşen / 2 169 geçen: `zamanlayici-imha` M-1 ve M-6 ile `vm-betik-bekcisi` "Sifreleme-Bekle"
  5 saniyelik süre sınırını aştı; `yedek-kapsayici` YK-8 gecikme ölçümünde 50 ms sınırına karşı 52,1 ms verdi;
  `zamanlayici-imha` M-7, zaman aşımına uğrayan M-6'nın bıraktığı durumdan düştü. Aynı koşuda `GOC_TAM … sureMs=187773`
  (sessiz makinede 56 324): makine yük altındaydı — koşu, P2 işçisi rehber ekinde çalışırken başlatılmıştı.
  (b) pencere testleri 2 düşen / 188 geçen: `YP-2` ve `Z-1`, ikisi de 00:10'da koştu. Kökler gün değişmeden hazırlanmış,
  gün değişince gece işleri bir kez daha koşmuştu (`Z-1` koşu sayısını 1 beklerken 2 gördü; `YP-2` değişiklik beklemezken
  kapanış yedeği alındı). `Z-1` düşünce aynı dosyanın dört testi koşmadı.
  (c) `npm run duman` koşmadı (`ILKADIM_VERI_YOK`): liderin komutunda veri klasörü verilmemişti.
  **İkinci koşu (00:12 – 01:31; işçiler boşta, gün içinde) YEŞİL.** Web `vitest` 412 dosya / 7 524 test · masaüstü
  `vitest` 108 dosya / 2 174 test, düşen 0, atlanan 0 (Y9-1 tabanı 2 162; fark P1'in on iki yeni iddiası) · pencere
  testleri 201 geçti (57,9 dakika) · duman `DUMAN_OK electron=45.7.0`. Kod iki koşu arasında değişmedi (yalnız
  `docs/runbooks/yayimlama.md`, rehber eki). P2-4, P2-7 ve E-3 bu koşunun içinde geçti; dört belge bekçisi bu kayıttan
  sonra lider eliyle bir kez daha koşuldu.
  **Dersler:** tam kapı koşusu işçi çalışırken başlatılmaz (CLAUDE.md'de yazılı kural; bu koşuda çiğnendi) · pencere
  testleri gece yarısını aşacak saatte başlatılmaz (yaklaşık 60 dakika sürer; 23:00'ten sonra başlatılmaz) · `npm run
  duman` komutuna `ILKADIM_VERI` verilir.
  **Kapsam dışı bulgu (6):** kökteki `README.md`, bir `ci` koşusunun hedef bedeli için "en çok 1,20 $" der; bu, özel depo
  dönemine aittir (herkese açık depoda standart koşucular ücretsizdir). Dokunulmadı.
- **2026-12-25 — commit, gönderim ve `ci` (lider adımı 5).** Yerel commit `911be7e3` (kullanıcı: "Commit at"; 22 dosya).
  Gönderim (kullanıcı: "Evet, dev dalına gönder"): önce adres denetimi — gidecek dört commit'te kişisel adres 0;
  `98adcc46..911be7e3`, uzak `dev` = yerel `dev`. Gönderim `yayim` akışını tetiklemedi (koşu listesinde yalnız `ci`).
  `ci` koşusu 51722345147 **ilk denemede yeşil**: `web` yaklaşık 6 dakika (412 dosya / 7 524 test), `masaustu` yaklaşık
  24 dakika (`vitest` 108 dosya, 2 173 geçen + 1 atlanan — koşucunun kod sayfası; gömülü pgTAP 116 dosya / 4 957; duman
  `DUMAN_OK`). Y9-1'in açık sorusu için ilk veri: oturum sonu ve yedek yöneticisi testleri bu koşuda düşmedi (tek koşu;
  Y8-10'un iki gönderiminde ilk deneme kırmızıydı).
- **2026-12-25 — `deneme-0.9.2` etiketi ve `yayim` koşusu (lider adımı 6; kullanıcı: "Gönder").** Etiket `911be7e3`
  commit'ine atıldı ve gönderildi. `yayim` koşusu 51729526860 **ilk denemede yeşil** (`derleme` yaklaşık 3 dakika,
  `taslak` yaklaşık yarım dakika): `YAYIM_DENETIM_OK surum=0.9.2 tur=deneme`, `PAKET_OK dosya=1579 mb=142.6
  disBagimlilik=0`, `YAYIM_OK surum=0.9.2 taslak=true varlik=3`. Kaynak depoda taslak `v0.9.2`: üç varlık
  (`IlkAdim-Kurulum-0.9.2.exe` 159 914 211 bayt, `.blockmap`, `latest.yml`); kurucunun günlükteki sha256 başı
  `22531d46b7906b38`. **Ölçülen varsayımlar:** (1) iş düzeyindeki yazma izni koşucuda geçti — akışın kendi jetonu sürüm
  kaydını açtı (K-Y9-24); (2) taslağın hedef commit'i `911be7e3` (K-Y9-28; etiketin kendisi yayımda oluşur, lider adımı
  8'de ölçülür); (3) taslak dışarıdan görünmüyor — oturumsuz üç istek (etiketle sürüm, son sürüm, `latest.yml`) 404;
  (4) gözden geçirme odağı (7) deneme yolunda sorun çıkarmadı (etiketlenen commit varsayılan dalın ucu). Taslak açılırken
  yeni koşu başlamadı. **Ölçülmedi:** aynı sürümün taslağı varken yeniden koşunun `surum-var` ile durması (Y8-8'de
  ölçülmüştü; yeni jetonla yeniden ölçmek ayrı bir koşu ister).
- **2026-12-25 — kabul turu hazırlığı ve başlangıcı (lider adımı 7; kullanıcı: "Evet, indir ve turu başlat").**
  Taslağın üç varlığı boş bir klasöre indirildi; kurucunun sha256 değeri yayım günlüğündekiyle aynı, `latest.yml` sürümü
  0.9.2; kurucu ve `.blockmap` `apps/desktop/.bin/paket` altına kopyalandı (kurucu bu bilgisayarda çalıştırılmadı).
  `npm run derle`, `npm run paket-hazirla` (`PAKET_OK dosya=1579`), sonra dört deneme kurucusu: `PAKET_SONRAKI_OK
  surum=0.9.3`, `PAKET_DENEME_OK tur=goclu surum=0.9.5 ekGoc=3`, `tur=bozuk surum=0.9.4 ekGoc=2`, `tur=yavas surum=0.9.3
  ekGoc=1`. **Bellek kuralı bu koşu için kullanıcı kararıyla esnetildi:** boş bellek 5,1 GB ölçüldü; kullanıcının
  isteğiyle iki işçi oturumu arşivlendi ve Opera kapatıldı (10,2 GB); kural en az 11 GB der, lider başlatmadı ve sordu;
  kullanıcı "10,2 GB ile başlat" dedi. Tur 08:37'de 10,4 GB boş bellekle, bağımsız süreçte başladı
  (`.bin/vm/kosu-hepsi-y9-1b.cikti.log`); başlamadan önce makine `durum=Off kontrolNoktalari=temiz`. Süreye bağlı bir
  senaryo düşerse önce bellek darlığı olasılığı günlükten ölçülür.
- **2026-12-25 — kabul turunun sonucu: KALDI (21 geçti, 2 kaldı; lider adımı 7 açık).** Tur 08:37 – 10:51 arasında koştu
  (`KABUL senaryo=hepsi sonuc=kaldi sureSn=8045`); hata günlüğü 0 bayt; bitişte makine `durum=Off
  kontrolNoktalari=temiz`. K-1 … K-8, K-10 … K-22 geçti; **K-9 ve K-23 kaldı.** Lider durdu; yeniden koşu ve düzeltme
  ayrı onay ister.
  - **K-23 (ürünle ilgisi yok — bu bilgisayarın belleği).** Senaryonun 22 ölçümü geçti (`ogrenci-kur` …
    `geri-yukleme-basladi`); geri yükleme sırasındaki ikinci kesintiden sonra makine yeniden başlatılamadı: Hyper-V
    `0x8007000E` (sanal makineyi başlatmaya yetecek bellek yok). Neden: 10:49:46'da bu bilgisayarda bir Android
    öykünücüsü başladı (`qemu-system-x86_64`, 2,4 GB; kullanıcının başka işi), 09:14'te de ikinci bir `java` süreci
    (3,9 GB); tur bittiğinde makine kapalıyken boş bellek 8,3 GB ölçüldü (makine 8 GB ister). Lider bu süreçlere
    dokunmadı. Ders: bellek kuralı (en az 11 GB) esnetilince tur son senaryoda düştü; kural esnetilmez ve tur sürerken
    bu bilgisayarda bellek isteyen iş açılmaz.
  - **K-9 (ürün bulgusu; zamanlamaya bağlı; Y9-1b değişikliğinden bağımsız).** "Yeniden başlat" yarısı geçti (5 ölçüm).
    "Kapat" yarısında (`shutdown.exe /s /t 0`) üç ölçüm kaldı: `kapat-temiz-durus` (`kumeDurumu="in production"`,
    beklenen `shut down`), `kapat-kurtarmasiz-acildi` (`kurtarma=1`) ve `kapat-acilis-suresi-ms` (`sureMs=8925`,
    sınır 5 000). `kapat-nobetci-kaydi` ve `kapat-kilit-panel` geçti: yardımcı süreç işini yaptı (`boru-yazildi`,
    `pid-kalkti ms=272`) ve program kurtarmadan sonra açıldı. Kanıt `.bin/vm/sonuc/K-9-pg.log` (saatler UTC):
    `06:07:38.956 received fast shutdown request` → `06:07:39.160 server process (PID 9904) was terminated by exception
    0xC000026B` → `terminating any other active server processes` → `abnormal database system shutdown`; sonraki
    açılışta `database system was not properly shut down; automatic recovery in progress`, `redo starts at 0/24BA878`,
    `redo done at 0/24BABF8`. `0xC000026B`, Windows'un "oturum kapanırken yeni süreç başlatılamadı" kodudur: hızlı
    kapanış sürerken PostgreSQL'in başlattığı yeni bir alt süreç Windows kapanışına denk geldi, PostgreSQL bunu çökme
    saydı ve kapanış denetim noktasını yazmadan çıktı. Veri kaybı yok (kurtarma yaklaşık 1 kB günlük kaydını yeniden
    oynattı), sonuç yalnız yavaş açılış (8,9 sn). Aynı koşunun "yeniden başlat" yarısında kapanış temizdi (denetim
    noktası 1,2 sn'de bitti). **Liderin yorumu (ölçülmedi):** yeni alt süreç, bağlantıları kesilen PostgREST'in hemen
    yeniden bağlanma denemesinin arka ucu olabilir; 9904 numaralı sürecin kimliği günlükte yok. **Y9-1b ile ilişkisi:**
    0.9.1 ile 0.9.2 arasında ürün kaynağında yalnız iki dosya değişti (`erisim.ts`, `depo.ts`: güncelleme adresi);
    kapanış kodu aynıdır, yani bu zayıflık yayımdaki 0.9.1'de de vardır. K-9 önceki turlarda geçmişti (Y8-6 ve Y8-10
    kayıtları). Bulgu Y9-2 (kesintiye dayanıklılık) kartının girdisidir; düzeltme ayrı kart ve ayrı onay ister.
- **2026-12-25 — K-9 ve K-23 yeniden koşuldu: ikisi de GEÇTİ (kullanıcı: "Öykünücüyü kapat, K-9 ve K-23'ü yeniden
  koş"; lider adımı 7 kapandı).** Kullanıcının isteğiyle Android öykünücüsü kendi kapatma komutuyla kapatıldı (iki
  `java` sürecine dokunulmadı); boş bellek 11,4 GB (kural esnetilmedi), makine `durum=Off kontrolNoktalari=temiz`.
  İki senaryo 11:00'de bağımsız süreçte art arda başladı (`.bin/vm/kosu-k9-k23-y9-1b.cikti.log`), 11:15'te bitti; hata
  günlüğü 0 bayt; bitişte makine `durum=Off kontrolNoktalari=temiz`. Kod ve kurucu iki koşu arasında değişmedi.
  - `KABUL senaryo=K-9 sonuc=gecti sureSn=294`: 10 ölçüm, kalan 0. `kapat-temiz-durus kumeDurumu="shut down"`,
    `kapat-kurtarmasiz-acildi kurtarma=0 … sureMs=4090`; "kapat" yarısında bu kez `received fast shutdown request` →
    `checkpoint complete` → `database system is shut down`, `0xC000026B` satırı yok.
  - `KABUL senaryo=K-23 sonuc=gecti sureSn=594`: 30 ölçüm, kalan 0.
  - **Turun toplamı:** 23 senaryonun 21'i ilk koşuda, ikisi ikinci denemede geçti. K-23'ün ilk düşüşü bu bilgisayarın
    belleğindendi. K-9'un ilk düşüşü ürünün zamanlamaya bağlı zayıflığıdır ve **düzeltilmedi**: ikinci denemenin geçmesi
    zayıflığın kalktığını göstermez; Y9-2 kartının girdisi olarak durur.
  - **Kanıt notu:** yeniden koşu `.bin/vm/sonuc/K-9-pg.log` dosyasının üzerine yazdı; ilk koşunun günlüğü artık o
    dosyada değildir, belirleyici satırları yukarıdaki kayıtta aynen durur. Ders: düşen senaryo yeniden koşulmadan önce
    kanıt dosyaları (`K-<n>-*.log`, `K-<n>.json`) başka bir ada kopyalanır.
