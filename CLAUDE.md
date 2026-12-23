# CLAUDE.md — Proje Çalışma Kuralları

Her oturum önce bu dosyayı, sonra `teknik-mimari.md`'yi okur. **teknik-mimari.md tek
doğru kaynaktır** — kod onunla çelişirse ya doküman güncellenir ya kod düzeltilir.

## Ürün (GÜNCEL 2026-12-16 — yerel Windows uygulaması, geçiş sürüyor)

- Tek anaokulunun tek Windows 11 bilgisayarında çalışan okul yönetim programı. Arayüz React 19 + Vite +
  Tailwind v4; kabuk Electron 45; veritabanı programın içinde gelen PostgreSQL 17 + PostgREST (SQL, RLS ve pgTAP
  korunur); sunucu programları (`supabase/functions`) programın kendi sürecinde çalışır. Bulut hizmeti ve yayında
  site yoktur; internet yalnız iki iş için kullanılır: kura rastgeleliği (iki drand adresi; o da yoksa salon yolu vardır)
  ve programın yeni sürümünü denetleyip indirmesi (GitHub'daki dağıtım deposu; Y8-5, 2026-12-18). Okul verisi dışarı gitmez.
- Monorepo: `apps/web` (arayüz) · `apps/desktop` (masaüstü programı) · `packages/shared` (ortak TS, alias
  `@shared/*`) · `supabase/` (migrations, pgTAP, sunucu programları). Kökte package.json YOKTUR — npm işleri
  `apps/web` ve `apps/desktop` içinde koşar.
- Eski uygulama (İlkadım; Firebase) 2026-08-04'te söküldü (teknik-mimari §20); çok kiracılı web SaaS dönemi
  2026-11-11'de kapandı. Firebase'in ve öbür bulut hizmetlerinin geri sızmasını
  `apps/web/tests/bulut-bekcisi.test.ts` kalıcı denetler.

## GEÇİŞ — yerel Windows uygulaması (2026-11-11 → teslim; KALICI, kullanıcı onaylı)

- Ürün, tek okulun tek Windows 11 bilgisayarında çalışan yerel masaüstü uygulaması **İLK ADIM**'a
  dönüştürülüyor (Electron + gömülü PostgreSQL 17 + PostgREST; SQL/RLS/pgTAP korunur). Kararlar
  K-YW-1…54: tasarım `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md`; yol
  haritası `docs/superpowers/plans/2026-11-11-yerel-windows-gecisi-ana-yol-haritasi.md` (Y0–Y10;
  her aşamanın görev planı o aşama başlarken `writing-plans` ile yazılır ve onaylanır). Teslimde
  "Bu Projeye Özel" uygulama adı **İLK ADIM** olur (PORTAL düşer); aşağıdaki bölümler yeniden
  yazılana dek web dönemini anlatır (teknik-mimari §0 madde 3).
- **Teslime dek `main`'e birleştirme YOK.** Yayım hattı K-YW-52: onaylı dev→main → GitHub Actions
  Windows derleme → TASLAK sürüm → Fable sanal makine turu → kullanıcı "Publish release".
  `saas-deploy.yml` Y0'da GitHub arayüzünden devre dışı bırakılmıştı, Y8-7'de silindi (2026-12-21); `trial-emails.yml`
  Y0'da devre dışı bırakılmıştı, çağırdığı EF ile birlikte Y2-3'te silindi (2026-11-12). `dev`'e push
  aşama (Y) kapanışında.
- Veri göçü YOK (K-YW-2); canlı site + Supabase prod Y0'da kapanır (K-YW-14). Hukukçuya gidilmez;
  hukuki metin değişikliği kullanıcı onayı ister (K-YW-53). Gerçek okul verisi ev (geliştirme)
  bilgisayarında yalnız acil durum kipinde ve Claude oturumu KAPALIYKEN açılır (K-YW-51).
- Web bağımlılıkları geçiş boyunca dondurulur (K-YW-12): yalnız güvenlik yaması ya da sökümün
  gerektirdiği değişiklik; masaüstü paketleri Y6'da, kalan web paketleri Y7-9'da tek koşuda yükseltildi (2026-12-16).
- Kural değişikliği takvimi (her biri aşama planı onayıyla tek commit): G105 abonelik kuralı
  Y2'de kalktı (2026-11-12) · G91 / G110 ve "Çok kiracılılık" Y3'te kalktı (2026-11-17; "Çok kiracılılık" →
  "Tek okul", K-Y3-7) · "Her ekranda 4 durum" Y4'te değişti (2026-12-06): yükleniyor / boş /
  hata + sağlık ekranlarında "kilitli" (disk şifrelemesi kapalı); rol listesi tek role indi · "Tek okul",
  "Tasarım sistemi" ve "Bu Projeye Özel" rol satırı Y5'te güncellendi (2026-12-08): tek `owner` üyeliği,
  arayüzde izin katmanı yok · "kilitli" durumu Y6-7'de ekranlara bağlandı (2026-12-11; "Tasarım
  sistemi" cümlesi güncellendi) · masaüstü çalışma kuralları Y6 kapanışında eklendi (2026-12-11; aşağıdaki
  "Masaüstü" maddesi, işçi brief'inin komutları) · giriş ekranı, tarayıcı kipi ve web e2e Y7-7'de kalktı
  (2026-12-15): ürün yalnız masaüstü köprüsüyle çalışır, e2e yalnız `apps/desktop` içindedir, web istemcisi
  ortam değişkeni okumaz (bekçi `apps/web/tests/tarayici-kipi-kalinti-bekcisi.test.ts`) · web yayın
  dosyaları, `check:bundle` / `check:headers` komutları ve gömülü realtime taklidi Y7-8'de kalktı (2026-12-16): ürün
  kodunda bulut hizmeti izi ve izin dışı dış adres yasaktır (bekçi `apps/web/tests/bulut-bekcisi.test.ts`; izinli dış
  sunucular yalnız iki drand adresi; Y8-5'te (2026-12-18) güncelleme için GitHub'daki dağıtım deposu
  `kariazep/ilk-adim-kurulum` ve GitHub'ın dosya sunucuları eklendi — yalnız ana süreçteki güncelleme oturumundan,
  kural `apps/desktop/src/ana/kurallar/erisim.ts` `guncellemeIstegiKarari`) · "Ürün", "Hesap/altyapı durumu" ve masaüstü kapı
  listesi Y7 kapanışında yeniden yazıldı (2026-12-16) · CI masaüstü testlerini Y8-7'de aldı, Docker ve Supabase komut satırı
  aracı aynı koşuda bırakıldı (2026-12-21, K-Y8-3): veritabanı testleri yalnız programın kendi PostgreSQL'inde koşar, iş
  akışının kuralları `apps/desktop/tests/ci-bekcisi.test.ts` ile kilitlidir · pencere testleri CI'dan Y8-7b'de çıktı (2026-12-21,
  K-Y8-31; lider yerelde koşar) ve depoda satır sonu kökteki `.gitattributes` ile LF'ye sabitlendi · yayım hattı Y8-8'de kuruldu
  (2026-12-22, K-Y8-33: `yayim.yml` kurucuyu GitHub'ın koşucusunda derler ve dağıtım deposunda TASLAK sürüm açar; ilk deneme
  koşusu yeşil, kurucu sanal makinede K-1'den geçti; kurallar `apps/desktop/tests/yayim-bekcisi.test.ts` ile kilitlidir, adımlar
  `docs/runbooks/yayimlama.md` rehberindedir) · kaynak Y8-8b'de geçmişsiz
  olarak herkese açık depoya taşındı (2026-12-21, K-Y8-34 … K-Y8-41; kurallar aşağıdaki "Açık depo" bölümünde, bekçi
  `apps/web/tests/acik-depo-bekcisi.test.ts`) · KVKK denetim listesi ve kullanım rehberleri Y8-9'da yazıldı (2026-12-22,
  K-Y8-42 … K-Y8-44: altı rehber `docs/runbooks/` altındadır — 2018/10 karşılık tablosu, ihlal olay planı, yıllık güvenlik
  kontrolü, yedek ve geri yükleme, acil durum provası, kurulum; `legal/incident.md` ve `docs/runbooks/restore.md` silindi. Olay
  planının metni kullanıcı onaylıdır, her değişikliği onay ister (K-Y8-43). Rehbere yazılan her düğme ve ekran adı kaynaktaki
  metinle aynen yazılır ve adım sırası ürünün koduna karşı ölçülür: lider aracı `.claude/araclar/rehber-etiket-denetle.mjs`,
  depo kökünden, son satırı `ETIKET_DENETIM bulunmayan=0`) · kabul turu Y8-10'da on yediden yirmi üç senaryoya çıktı, gerçek
  adresten güncelleme ölçüldü ve Y8 kapandı (2026-12-23, K-Y8-45 … K-Y8-49: sürüm 0.9.1; dağıtım deposunda `v0.9.0` ve `v0.9.1`
  yayımlandı; Y1 deneme klasörü `spike/yerel-windows/` silindi, eski özel deponun geçmişinde durur. Kabul turu bir ürün kusuru
  bulursa lider durur ve kanıtıyla kullanıcıya taşır; düzeltme ayrı kart ve ayrı onay ister. Sürücüye yeni bir ekran öğreten iş
  `apps/desktop/arac/vm/adim-uret.ts` dosyasını ve `apps/desktop/tests/vm-adim-uret.test.ts` testini de dosya listesine alır.
  "Süreç: push/deploy" bölümü aynı gün yayım hattına göre yeniden yazıldı) · tam yeniden yazım Y10'da (K-YW-49).
- **Masaüstü (`apps/desktop`; Y6 kapanışı 2026-12-11, Y7 kapanışı 2026-12-16, Y8 kapanışı 2026-12-23; ayrıntı `apps/desktop/README.md`, teknik-mimari §21):**
  Electron YALNIZ `node arac/electron-kos.ts` ile açılır (ortamdaki `ELECTRON_RUN_AS_NODE` değişkenini siler)
  ve her koşuda `ILKADIM_VERI` verilir: mutlak, yalnız ASCII harfli, boş ya da o koşuya ait geçici klasör.
  **Paketlenmiş program (`IlkAdim.exe`) ve kurucu geliştirme bilgisayarında ASLA çalıştırılmaz** — yalnız sanal
  makinede (`arac/vm/vm-kabul.ps1`); bu bilgisayarda `C:\ProgramData\IlkAdim` altına hiçbir şey yazılmaz. Sanal
  makine koşusu liderin adımıdır: bağımsız süreçte başlatılır, başlamadan önce kullanıcıya haber verilir,
  bitince `durum=Off kontrolNoktalari=temiz` doğrulanır; süre ölçen tur masaüstü e2e ile aynı anda koşulmaz.
  Disk şifrelemesi durumunu değiştiren komut (`manage-bde`, `Enable-BitLocker` …) bu bilgisayarda koşulmaz.
  Masaüstü kapıları: `npm run typecheck`, `npm run lint`, `npx vitest run`, `npm run e2e`, `npm run duman`;
  gömülü pgTAP `node arac/pgtap-kos.ts` (`ILKADIM_VERI` ve iki `--beklenen` bayrağıyla; tek dosya için `--dosya <ad>`; pgTAP
  uzantı dosyaları depodan `npm run pgtap-kur` ile kurulur — Y8-7, 2026-12-21; veritabanı testlerinin tek yolu budur). Pencere testleri
  `apps/web/dist` klasörünü okur: web kaynağı değiştiyse önce `apps/web` içinde `npm run build`. Arayüz işinde
  `npm run ui:tara` ve `npm run ui:dugme` de koşar. Kurucu (`IlkAdim-Kurulum-<sürüm>.exe`) `npm run paket-hazirla` →
  `npm run paket` ile üretilir; güncelleme senaryosunun sonraki sürüm kurucusu `npm run paket-sonraki` ile (Y8-6, 2026-12-21),
  deneme kurucuları `npm run paket-goclu`, `npm run paket-bozuk` ve `npm run paket-yavas` ile (Y8-10, 2026-12-22); hepsi
  yalnız sanal makine içindir, dağıtılmaz. Kabul turu yirmi üç senaryodur (`vm-kabul.ps1 -Senaryo hepsi`, yaklaşık 130 dakika,
  süre sınırı 300 dakika, en az 11 GB boş bellek; Y8-10, 2026-12-23). Gerçek adresten güncelleme senaryosu K-24 turun
  dışındadır ve yalnız adıyla koşar (`-Senaryo K-24 -TabanKurucu <kurucu yolu> -HedefSurum <a.b.c>`; dağıtım deposunda
  yayımlanmış sürüme bağlıdır). Tur 22:45 – 00:00 arasında başlatılmaz (kura senaryosu gece yarısına denk gelirse düşer). Lider tam `vitest` ve e2e'yi işçiler boştayken koşar (aynı klasörde
  eşzamanlı koşu `postgres` / `postgrest` testlerini düşürebilir).
- **Y7'de gelen yerel karşılıklar ve bekçileri (teknik-mimari §21.11 – §21.16):** dosyalar veri kökünde durur ve
  yalnız ağ geçidinin `/storage/v1` uçlarından geçer (`apps/desktop/tests/gecit-dosya-uclari.test.ts`); gece işlerinin
  listesi ve onay isteyen üç imha işi sabittir, imha onaysız koşmaz (`apps/desktop/tests/zamanlayici-bekcisi.test.ts`);
  kura rastgeleliği ana süreçten istenir, tören ayrı Sahne penceresinde oynar (`apps/desktop/tests/e2e/kura.spec.ts`);
  metinlerde çevrimiçi / tarayıcı anlatımı yazılmaz (`apps/web/tests/yerel-anlatim-bekcisi.test.ts`); internet kesikken
  her ekran çalışır — sorgu ve kayıt ayarı `networkMode: 'always'`dır (`apps/desktop/tests/e2e/cevrimdisi.spec.ts`);
  sanal makine betikleri `apps/desktop/tests/vm-betik-bekcisi.test.ts` ile kilitlidir.
- İşlev gövdeleri migration metninden DEĞİL katalogdan alınır: programın kendi PostgreSQL'inden (lider aracı
  `.claude/araclar/katalog-dok.mjs` — depo kökünden, boş bir `ILKADIM_VERI` klasörüyle; `pg_get_functiondef` dökümünü
  yazar; Y8-7, 2026-12-21) ya da Y0 dökümü `docs/superpowers/specs/2026-11-12-y0-katalog-dokumu/`.

## Açık depo (KALICI — Y8-8b, 2026-12-21; kullanıcı onaylı)

- Kaynak depo herkese açıktır: `origin` = `kariazep/ilk-adim` (lisans PolyForm Noncommercial 1.0.0, K-Y8-34; MIT,
  Apache-2.0 ve CC BY-NC yeniden önerilmez). `origin`e gönderilen her commit, commit mesajı, dal, etiket ve iş akışı
  günlüğü herkese görünür ve geri alınamaz.
- Depoya gizli değer, kişisel e-posta, gerçek okul verisi ve gerçek kişi bilgisi girmez: dosyaya da, commit mesajına da,
  karta ve rapora da. Zorlayıcı kapı `apps/web/tests/acik-depo-bekcisi.test.ts`dir; kartları ve belgeleri de tarar (karta
  e-posta ya da jeton örneği yazılmaz).
- Commit'ler GitHub'ın gizli e-posta adresiyle atılır (bu klasörün git ayarı). Lider her gönderimden önce
  `git log --format=%ae origin/dev..dev` çıktısını okur; kişisel adres görürse göndermez. GitHub da kişisel adresli
  commit'in gönderimini reddeder (kullanıcının hesap ayarı); bu koruma kapatılarak ya da dolanılarak gönderim yapılmaz.
- Eski geçmiş yeni depoya gönderilmez. Eski özel depo geçmişiyle birlikte arşivdir (yerelde `ozel-arsiv`; salt okunur).
  `main` teslime dek açılmaz (K-YW-52): yeni depoda `main`e gönderim yayım hattını asıl sürüm olarak başlatır.
- Dışarıdan gelen çekme isteği (pull request) `dev`e açılır; birleştirme yalnız kullanıcının açık onayıyla, lider
  değişikliği okuyup kapıları koştuktan sonra yapılır. Bütün dış katkıcıların iş akışı koşusu onay ister (depo ayarı,
  K-Y8-40). `ci` çekme isteğinde de koşar ve gizli değer okumaz; jetonu gören `yayim` akışına çekme isteği tetikleyicisi,
  hiçbir akışa `pull_request_target` eklenmez.
- Lisans ya da hukuki metin değişikliği kullanıcı onayı ister (K-YW-53).

## Tek okul (özet — §4 bağlayıcı)

- Veritabanında tek okul satırı yaşar (K-Y3-7, 2026-11-17). Her domain tablosunda
  `organization_id … not null` + RLS AÇIK + pozitif / negatif pgTAP korunur. Okulda tek `owner`
  üyeliği yaşar (Y5 kapanışı, 2026-12-08): öğretmen / veli / muhasebe için yazılmış politika, işlev
  ve izin kalmadı; rol CHECK kısıtı beş değerle durur (daraltılmadı). Rol dışı üyelik fikstürü
  yalnız pgTAP duman dosyasında (`147_y5_yonetici_duman.sql`) yazılır (K-Y5-11). Panelden elle şema
  değişikliği YASAK.
- RLS erişim kontrolüdür; iş kuralı sunucu programında. `service_role` anahtarı istemciye
  girmez. Kodda okul adı/id sabiti yazılmaz.

## Tasarım sistemi (özet — §9 bağlayıcı)

- Token'lar `apps/web/src/styles/app.css` @theme'de; ham hex renk ve rastgele ölçü
  (`w-[347px]`) YASAK; `dark:` öneki YASAK (tema token-tabanlı `.dark` override; iki
  tema — açık/koyu). Ekranda ham `<button>`/`<input>` yok — yalnız `components/ui/`
  (Radix + cva + forwardRef). Badge 5 tone (genişletilmez); kategori/kimlik etiketi
  asla semantic tone almaz (accent pill). design-guard testi + `/dev/showcase` zorunlu.
  Liste ekranında dışa aktarma yalnız `components/ui/disa-aktar-menusu.tsx` ile (G109);
  Excel/CSV/PDF tek tanımdan (`features/<x>/disa-aktarim.ts`). Her ekranda 3 durum:
  yükleniyor / boş / hata. Sağlık bilgisi gösteren her yerde ayrıca "kilitli" (disk şifrelemesi
  açık değil; ekranlara Y6-7'de bağlandı, 2026-12-11): kilit `useSaglikKilidi` ile sorulur
  (`features/masaustu/saglik-kilidi.ts`), kilitliyken sağlık sorgusu atılmaz
  (`enabled: !yukleniyor && !kilitli`) ve `SaglikKilitliDurum` çizilir (`UnauthorizedState`
  `tur="kilitli"` + "Nasıl açılır?"). Yeni bir sağlık tablosu ya da işlevi eklenirse ağ geçidi
  sağlık kapısının listesi (`apps/desktop/src/cekirdek/gecit/saglik-kapisi.ts`) de güncellenir —
  bekçi `apps/desktop/tests/saglik-katalog-bekcisi.test.ts`. Sayfa içi "yetkisiz" dalları,
  izin kancası ve rol kapısı Y5'te kalktı (2026-12-08): arayüzde rol ya da izin soran kod YAZILMAZ
  (bekçi `apps/web/tests/rol-kalinti-bekcisi.test.ts`); erişim denetimi veritabanında (RLS +
  `role_can`) ve sunucu programlarındadır.

## Süreç: push/deploy (KALICI — kullanıcı kararı 2026-07-27; commit onayı 2026-11-17; yayım hattına göre yeniden yazıldı 2026-12-23)

- **Aşama içinde YALNIZ yerel commit, o da kullanıcının AÇIK onayıyla** (kullanıcı kararı
  2026-11-17; önceden yerel commit onay beklemezdi). Commit Türkçe, Conventional Commits + trailer
  `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`. Aşama içinde gönderim (push), etiket ve yayım YOK.
- Commit-tipi sözlüğü (Aşama 13 Görev 10 — SABİT liste): izinli tipler yalnız
  `feat|fix|docs|test|refactor|chore` (gövde Türkçe, tip İngilizce) — geçmişteki
  `ince`/`düzeltme`/`sertleştirme` gibi TÜRETİLMİŞ tipler TEKRARLANMAZ.
- **Dal politikası (KALICI — kullanıcı kararı 2026-08-20):** depoda yalnız `dev` yaşar; `main` teslimde
  açılır (K-YW-52). Feature/fix dalı AÇILMAZ. Tüm iş doğrudan `dev`'de yapılır; her ayrı iş
  kendi commit'iyle kapanır; yeni işe SIFIR değişiklikle (temiz çalışma ağacı) başlanır.
- **Aşama kapanışında** (teknik-mimari.md §1'deki 10 aşama): kullanıcının açık onayıyla `dev`'e
  toplu gönderim; gönderimden sonra lider `ci` koşusunu okur.
- **Yayım hattı (K-YW-52; Y8-8'de kuruldu, Y8-10'da baştan sona ölçüldü; adımlar `docs/runbooks/yayimlama.md`):**
  kullanıcının onayladığı `dev` → `main` birleştirmesi → `yayim.yml` kurucuyu GitHub'ın koşucusunda derler ve dağıtım
  deposunda (`kariazep/ilk-adim-kurulum`) TASLAK sürüm açar → lider o kurucuyu sanal makinede kabul turundan geçirir →
  "Publish release" düğmesine YALNIZ kullanıcı basar. Deneme sürümü aynı hattan geçer: `dev`deki commit'e kullanıcı
  onayıyla `deneme-<sürüm>` etiketi atılır. `main` teslime dek açılmaz. Aynı sürüm ikinci kez yüklenmez (hat `surum-var`
  ile durur); yeni yayım için sürüm numarası yükseltilir. Yayımlanan sürüm herkese görünür ve kurulu programlar onu
  kendiliğinden indirir: yayım geri alınamaz sayılır.
- Tek istisna: kullanıcının açık "şimdi push et" talebi. Force push / `--no-verify` yasak.
- Ajan `main`'e asla push yapmaz; açık onay olmadan commit atmaz, etiket atmaz, sürüm yayımlamaz ve dağıtım deposuna
  yazmaz; `dev`'e push yalnız aşama kapanışında kullanıcı onayıyla ya da açık talepte; yeni bağımlılığı önce gerekçesiyle
  konuşur; CI'yı deneme-yanılmayla düzeltmez (kırmızı koşunun nedeni günlükten okunur; kod değişmeden yeniden koşturma
  yalnız teşhisten sonra, kullanıcı onayıyla ve bir kez yapılır); `.env`/anahtarlara dokunmaz.

## Çalışma düzeni (KALICI — takım lideri + Opus 5.6 alt oturumları; kullanıcı kararı 2026-11-17; önceki Fable → Opus → Sonnet iş akışı düzeni aynı gün emekli)

- **Ortam ve roller:** geliştirme Claude masaüstü uygulamasının Code sekmesinde yürür (VS Code
  eklentisi bırakıldı, 2026-11-17). Kullanıcıyla konuşan **ana oturum takım lideridir** (Fable
  5.2); liderin `start_session` ile açtığı her oturum **işçidir** (Opus 5.6). Brief'le açılmış
  oturum işçidir: kodu o yazar, aşağıdaki "İşçi alt oturum" maddesi ona yazılmıştır ve lider
  maddeleri ona uygulanmaz.
- **Takım lideri proje kodu yazmaz; hızlı hat yoktur** — düzeltme küçük de olsa işçiye gider.
  Liderin kendi yazdıkları proje kodu sayılmaz: plan, brief, koşu kaydı ve denetim raporu, bu
  dosya, teknik-mimari §13 / §19'un süreç satırları, hafıza, `.claude/` altındaki ayar ve araçlar.
- **1. Oku ve kanıtla:** lider projeyi kendisi okur ve sorunları kanıtıyla listeler (dosya ve
  satır ya da komut çıktısı); kanıtsız madde listeye girmez.
- **2. Böl ve onay al:** iş, dosyaları ÇAKIŞMAYAN en fazla 4 pakete bölünür (her dosya tek
  pakete; paketlerin birbirinden isteyeceği arayüz plana ÖNCEDEN yazılır). Her paketin kabul
  ölçütü zorunludur ve doğrulanabilir yazılır (komut + beklenen çıktı). Plan kullanıcıya
  gösterilir; açık onay gelmeden hiçbir alt oturum açılmaz. Onaydan sonra dosya listesi, kabul
  ölçütü ya da paket sayısı değişecekse onay yeniden alınır. **Tek istisna (kullanıcı kararı
  2026-11-18):** kartın kabul komutunda adı GEÇEN bir test dosyasında yalnız sayım / liste
  iddiası güncellenecekse (ürün kodu ve başka iddia değişmeden) yeniden onay gerekmez — lider
  işçiye izni verir, karta not düşer ve kullanıcıya adım özetinde bildirir.
- **3. Dağıt:** onaydan sonra her paket için AYRI bir alt oturum açılır: `start_session`
  (`initiation: "user_asked"`, `context: "fresh"`, `model: "claude-opus-5-6"`, `effort` aşağıdaki
  efor maddesine göre, `wake_when_done: true`; `use_worktree` verilmez — oturumlar bu klasörü ve
  `dev` dalını paylaşır, yeni dal açılmaz). Araç listede yoksa önce `ToolSearch` ile yüklenir:
  `select:mcp__ccd_session__start_session`. **Agent aracı kullanılmaz.** Her brief şunları taşır:
  "bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın" cümlesi · paketin işi ·
  dokunabileceği dosyalar (tam liste) · kabul ölçütü · "bitince typecheck ve test çalıştır"
  (`apps/web` içinde `npx tsc --noEmit` + hedefli `npx vitest run <dosya>`; masaüstü paketinde
  `apps/desktop` içinde `npm run typecheck` + hedefli `npx vitest run <dosya>`) · rapor biçimi.
  Açılışın ardından lider `get_session` ile modelin `claude-opus-5-6` ve eforun istenen düzey
  olduğunu doğrular.
- **4. Yönet:** lider alt oturumları bu ana oturumdan yönetir: raporlarını okur, takılanı
  yönlendirir, hatalı işi AYNI oturuma geri gönderir (`SendMessage`, oturumun `local_…`
  kimliğiyle). **Düzeltmeyi kendisi yapmaz.** Aynı paket iki geri gönderimde kabul ölçütünü
  karşılamazsa lider durur ve durumu kanıtıyla kullanıcıya taşır.
- **5. Birleştir ve doğrula:** hepsi bitince lider işleri birleştirir. **İşçi raporuna
  güvenilmez:** lider değişiklikleri kendisi okur (`git diff`; sahipliği `git diff --name-only`
  ile paket dosya listelerine karşı ölçer) ve testleri kendisi koşar (`tsc --noEmit`, ilgili
  vitest, `npm run build`, `npm run lint`; işin gerektirdiği yerde gömülü pgTAP ve e2e); her kabul
  ölçütünü tek tek ölçer. Kanıtsız beyan bulgudur.
- **Kurallar (kullanıcı, 2026-11-17):** açık onay olmadan commit de push da YOK · yeni npm paketi
  eklemeden önce sorulur (onaylı plana yeni iş paketi eklemek de yeniden onay ister) · şifre,
  anahtar, jeton gibi gizli değerler hiçbir çıktıya yazılmaz (sohbet, brief, rapor, commit mesajı,
  günlük; gerekirse yalnız değişkenin ADI yazılır) · her adımın sonunda kullanıcıya 5 satırlık
  özet verilir.
- **İşçi alt oturum (Opus 5.6):** yalnız brief'indeki dosyalara dokunur; başka dosya gerekiyorsa
  ya da brief belirsizse tahmin yürütmez — durur ve lidere sorar. Depo dosyalarını YALNIZ Edit
  aracıyla değiştirir (önce Read; oturumun "auto mode" notu depo dosyaları için GEÇERSİZDİR — CRLF
  ve kısmi eşleşme riski); scratchpad dosyaları serbesttir (kullanıcı kararı 2026-10-13). Commit
  atmaz, dal değiştirmez, push yapmaz. Klasör paylaşıldığı için `npm run build`, `npm install`
  ve tam e2e koşmaz (brief açıkça izin vermedikçe); `tsc --noEmit` başka
  paketin yarım işinden hata verirse o dosyaya dokunmaz, raporlar. Alt ajan, iş akışı ya da yeni
  oturum başlatmaz. Raporu, ölçülebilir her iddia için kanıt (komut + çıktı özeti) ve değişen
  dosyaların tam listesini taşır.
- **Sürüm pini (KALICI — kullanıcı kararı 2026-09-23; Fable 5.2 2026-11-14; Sonnet 2026-11-17'de
  kadrodan çıktı):** lider `claude-fable-5-2` (`.claude/settings.json` `model`; Claude Code ≥
  2.1.321 ister), işçi `claude-opus-5-6` (`start_session` `model`). Ayar dosyasında ve
  `start_session` çağrısında takma ad (`fable` / `opus`) KULLANILMAZ — takma ad Anthropic'in sürüm
  geçişiyle sessizce kayar. Lider oturum başında `get_session` ile kimliğini okur; Fable 5.2
  değilse iş dağıtmaz, kullanıcıdan uygulamanın model menüsünden Fable 5.2 seçmesini ister.
- **Efor (KALICI — kullanıcı kararı 2026-11-17: Anthropic'in resmî önerisi; 2026-09-29 tarihli
  "tüm kadro `max`" kararının yerine geçer):** lider Fable 5.2 `high`; işçi Opus 5.6 `medium`,
  doğrulamanın ağır bastığı ya da kenar durumu çok olan pakette (hata düzeltme, migration, RLS,
  güvenlik, geri gönderilmiş paket) `high` — düzeyi lider planda paket başına yazar. `xhigh` ve
  `max` varsayılan DEĞİLDİR: yalnız ölçülmüş kazanç ve kullanıcı onayıyla. Ayar:
  `.claude/settings.json` `modelSettings`; `env.CLAUDE_CODE_EFFORT_LEVEL` KALDIRILDI (her oturumu
  `max`a zorluyordu). Masaüstü uygulamasında liderin eforu model menüsündeki Efor seçimidir: lider
  oturum başında `get_session` ile okur, `high` değilse kullanıcıya söyler; işçinin eforu
  `start_session` `effort` alanıyla verilir (liderin düzeyini aşamaz). Dayanak: teknik-mimari §13.2.
- **Ultracode ve iş akışı KAPALI (kullanıcı kararı 2026-11-17; 2026-09-29 kararının yerine
  geçer):** `.claude/settings.json` `"ultracode": false` + `"workflowKeywordTriggerEnabled": false`
  (isteme yazılan `ultracode` sözcüğü iş akışı başlatmaz). Agent aracı ve Workflow kullanılmaz;
  yalnız kullanıcı bir iş için kendi sözüyle açıkça isterse ve yalnız o iş için (dayanak:
  teknik-mimari §13.2).
- Sürüm, efor ve ultracode yalnız kullanıcı kararıyla ve TEK commit'le değişir
  (`.claude/settings.json` + CLAUDE.md + teknik-mimari §13.2 + hafıza `orkestrasyon-hiyerarsisi`
  birlikte).
- **Bağımlılık koşusu (kullanıcı kararı K-G116-6, 2026-10-27'den uyarlandı):** `npm install` /
  `npm update` içeren iş TEK pakettir ve o sırada başka alt oturum koşmaz (`node_modules`
  paylaşılır). O pakette işçi argümansız `npm install` (brief'te yazılıysa `npm update`), tam
  `vitest run` (arka planda), `npm run build` koşabilir;
  `package-lock.json`u yalnız npm yazar ("yalnız Edit" kuralının tek istisnası); kilitteki geçişli
  bağımlılık değişimi yeni paket sayılmaz, doğrudan yeni paket / override ve argümanlı
  `npm install <paket>` yine yasaktır.
- **Frontend eşgüdümü (KALICI):** UI/bileşen işi içeren her pakette `frontend-design` skill'i
  devrede (brief'e yazılır); süreç becerileri (brainstorming/writing-plans) yaklaşımı belirler.
- Akış: plan (`writing-plans`; paket başına kabul ölçütü ZORUNLU) → kullanıcı onayı → Opus alt
  oturumları → lider: okuma + testler + build + lint → 5 satırlık özet → kullanıcı onayıyla
  commit → aşama kapanışında kullanıcı onayıyla `dev`'e toplu push (feature dalı/PR yok — dal
  politikası). `docs/audit/` raporu yalnız G-kapanışında, lider yazar.
- **Emekli ve SİLİNDİ (kullanıcı kararı 2026-11-17):** eski dağıtım betiği ve iki sınama aracı
  depodan silindi (`fable-opus-sonnet.js`, `betik-sinama.js`, `gecmis-oynat.js` — silindi, git
  geçmişinde durur); eski düzenin kuralları ve metni teknik-mimari §13.2a'da tarihçedir.
- Bu bölüm kalıcı kuraldır; hafızadaki `orkestrasyon-hiyerarsisi` kaydıyla aynı içeriktedir.

## Hesap/altyapı durumu (Y7 kapanışında yeniden yazıldı, 2026-12-16)

- **GitHub (Y8-8b, 2026-12-21):** kaynak depo herkese açık `kariazep/ilk-adim`dir (yerelde `origin`); `dev` = varsayılan ve
  tek dal, `main` teslime dek açılmaz. Eski özel depo `kariazep/Anaokulu-Kay-t-ve-Kura-Y-netim-Sistemi` 2026-12-22'de
  arşivlendi (yerelde `ozel-arsiv`; geçmiş orada, salt okunur). Dal koruması kurulmadı — koruma süreç kuralıyla sağlanır
  (herkese açık depoda ücretsiz planda kullanılabilir; ayrı karar).
- **Actions:** herkese açık depoda standart koşucular ücretsiz ve dakika sınırsızdır (Y8-8b; aylık kota ve tek koşu için
  1,20 $ hedefi özel depo dönemine aitti, K-Y8-17 tarihçedir). `ci` iş akışı `saas-ci.yml`dir (Y8-7, 2026-12-21): `dev`'e
  push'ta ve çekme isteğinde iki iş koşar — `web` (Ubuntu: lint, tür denetimi, testler, derleme) ve `masaustu` (Windows: tür
  denetimi, lint, birim testleri, gömülü pgTAP, duman; süre sınırı 120 dakika). Pencere testleri (`npm run e2e`) CI'da KOŞMAZ
  (K-Y8-31, Y8-7b, 2026-12-21): lider her koşu sonunda yerelde koşar. İkinci iş akışı `yayim.yml`dir (Y8-8): yalnız `main`e
  push'ta ve `deneme-*` etiketinde koşar, kurucuyu derler ve dağıtım deposunda taslak sürüm açar. `saas-deploy.yml` silindi.
  Dağıtım deposunda iki deneme sürümü yayımdadır: `v0.9.0` ve `v0.9.1` (kullanıcı 2026-12-23'te yayımladı; Y8-10'da gerçek
  adresten güncelleme bu ikisiyle ölçüldü). İkisi de yayında kalır (K-Y8-49); sürüm notları "okullara dağıtılmaz" der. Aynı
  sürüm yeniden gönderilirse hat `surum-var` ile durur ve var olana dokunmaz; yeni deneme için sürüm numarası yükseltilir.
  Dağıtım deposunun `README.md` dosyası kısa bir tanıtımdır (K-Y8-48, 2026-12-23); "deneme sürümü" cümlesi teslimde güncellenir.
  `ci`nin ilk denemesi zamanlamaya bağlı testlerden düşebilir (`yedek-yonetici` ve `arka-uc`; Y8-10'da iki gönderimde de
  görüldü): sağlamlaştırma Y9 girdisidir.
- **Yayında site ve bulut veritabanı YOK (Y0, 2026-11-11, K-YW-14; kullanıcı bildirimi):** iki Netlify sitesi ve
  Firebase projesi silindi; Supabase'in iki projesi (dev, prod) duraklatıldı, silinmedi; Turnstile, Google ve Gemini
  anahtarları iptal edildi; Sentry hesabı 2026-11-17'de kapatıldı (K-YW-50). Kalan hesap kapatmaları Y10'dadır 🔒.
- **Alan adı ve Resend (e-posta gönderimi) bekleyen iş DEĞİLDİR:** program e-posta göndermez (teknik-mimari §8.4
  tarihçedir).
- **Bekleyen 🔒 kullanıcı adımları:** ev ve okul bilgisayarında BitLocker'ın açılması (K-YW-48, K-YW-51). Dağıtım deposu
  `kariazep/ilk-adim-kurulum` Y8-8'de açıldı (bekleyen iş değildir).

## Çalışma Kuralları

### İletişim
- Bana Türkçe yanıt ver.
- Ben yazılım geliştirici değilim. Teknik terimi İngilizce kullan ama ilk
  geçtiğinde tek cümleyle ne olduğunu açıkla.
- Bir işlem yapmamı isteyeceksen terminal komutunu, tam dosya yolunu ve
  arayüzdeki adımları açıkça yaz.

### İlkeler (Andrej Karpathy'nin kodlama yönergelerinden bu projeye uyarlandı — kullanıcı kararı 2026-11-17)

Lider plan ve brief yazarken, işçi kod yazarken uygular; lider denetimde işi bu dört ilkeye
karşı da ölçer. İlkeler hız yerine dikkati seçer; küçük işte de plan → onay → alt oturum yolu
değişmez (hızlı hat yok), yalnız paket sayısı azalır ve brief kısalır.

- **1. Yazmadan önce düşün.** Varsayımı gizleme, açıkça yaz; emin değilsen sor. İstek birden
  çok biçimde anlaşılabiliyorsa sessizce birini seçme: seçenekleri önerinle birlikte sun. Daha
  basit bir yol varsa söyle; gerekiyorsa itiraz et. Bir şey belirsizse dur, neyin belirsiz
  olduğunu adıyla söyle ve sor — işçi lidere, lider kullanıcıya.
- **2. Önce sadelik.** İstenen sorunu çözen en az kod; varsayıma dayalı hiçbir şey. İstenmemiş
  özellik, tek kullanımlık kod için soyutlama, istenmemiş "esneklik" ya da ayarlanabilirlik,
  gerçekleşemeyecek durum için hata yönetimi YOK. 200 satırlık çözüm 50 satırla yazılabiliyorsa
  yeniden yazılır. Sınama sorusu: "Kıdemli bir mühendis buna gereksiz karmaşık der mi?" Bu ilke
  projenin zorunlu güvencelerini KALDIRMAZ: RLS ve izolasyon pgTAP'i, kapalı grant modeli, ekran
  durumları, i18n, tasarım sistemi ve bekçi testleri "fazlalık" değildir.
- **3. Cerrahi değişiklik.** Yalnız gerekene dokun; yalnız kendi dağınıklığını topla. Komşu
  kod, yorum ya da biçim "iyileştirilmez"; bozuk olmayan şey yeniden düzenlenmez; mevcut üsluba
  uyulur (sen başka türlü yazacak olsan da). Kendi değişikliğinin kullanılmaz bıraktığı import,
  değişken ve işlevi kaldır (onaylı paketin parçasıdır; "silmeden önce sor" kuralına girmez);
  önceden var olan ölü kodu silme, "Kapsam dışı bulgular"da bildir. Ölçü: değişen her satır
  doğrudan paketin işine ya da bir kabul ölçütüne bağlanabilmelidir.
- **4. Hedefe dayalı yürütme.** Başarı ölçütünü tanımla, doğrulanana dek döngüde kal. İş
  doğrulanabilir hedefe çevrilir: "doğrulama ekle" → geçersiz girdiler için test yaz, sonra
  geçir · "hatayı düzelt" → hatayı yeniden üreten testi yaz (önce KIRMIZI görülür), sonra geçir ·
  "yeniden düzenle" → testler önce de sonra da yeşil. Çok adımlı işte kısa plan yazılır:
  `adım → doğrulama` çiftleri. Kabul ölçütü "çalışsın" gibi zayıf yazılmaz; komut + beklenen
  çıktı olarak yazılır ki işçi soru sormadan kendi döngüsünü kapatabilsin.

İlkeler işliyorsa: diff'te (değişiklik dökümü) gereksiz değişiklik azalır, aşırı karmaşıklık
yüzünden yeniden yazım azalır, netleştirme soruları hatadan sonra değil uygulamadan ÖNCE gelir.

### Kapsam
- Sana verilen paketin (brief) dosya listesi dışındaki dosyalara dokunma.
- Görev sırasında ilgisiz bir hata/kötü kod fark edersen DÜZELTME. Sadece
  yanıtının sonunda "Kapsam dışı bulgular" başlığı altında listele.
- Dosya veya kod bloğu silmeden önce bana sor.
- Yeni bir npm paketi eklemeden önce bana sor ve neden gerektiğini açıkla.

### Kod
- Arayüzde görünen hiçbir metni koda gömme (hardcoded string yasak).
  Tümü i18n anahtarı üzerinden gelmeli.
- Veritabanı enum değerlerini değiştirme. Kullanıcıya gösterilecek etiketi
  ayrı bir eşleme (label map) üzerinden üret.
- Her migration dosyası supabase/migrations/ altına, tarih önekiyle.
  Her migration'ın başına yorum olarak geri alma (rollback) SQL'ini yaz.
- Yeni tablo oluşturduğunda RLS'i (Row Level Security — satır bazlı erişim
  kontrolü) mutlaka aç ve varsayılanı "kimse erişemez" yap, sonra izin ver.
- (G40, 2026-08-27) **Grant modeli KAPALIDIR** (teknik-mimari.md §4.6). `public`
  şemasındaki yeni **tablo ve sequence**'lar artık "kimse erişemez" DOĞAR — ihtiyaç
  varsa hak AÇIKÇA `grant` edilir (ör. `grant select on public.yeni_tablo to
  authenticated;`). Yeni **fonksiyon** "kimse erişemez" DOĞAMAZ: PostgreSQL'in
  kablolu varsayılanı her fonksiyona `PUBLIC EXECUTE` verir ve bu varsayılan
  `alter default privileges` ile kaldırılamaz — bu yüzden fonksiyon yaratan HER
  migration `revoke all on function public.<ad>(<imza>) from public, anon,
  authenticated;` üçlüsünü yazmak ZORUNDADIR (§4.2 md.8'in devamı). Üçlü revoke
  service_role'ü KAPSAMAZ; yalnız-DEFINER-içi saf yardımcı fonksiyonlarda
  service_role'den de açıkça revoke edilir — dar duruş. Aynı toptan
  revoke `supabase_auth_admin`'in `public` fonksiyonlarındaki EXECUTE'unu da aldı
  (bugün zararsız); `[auth.hook.*]` blokları açılırsa hook fonksiyonuna açıkça
  `grant execute … to supabase_auth_admin;` yazılması ZORUNLUDUR. Tek zorlayıcı
  kapı: `supabase/tests/database/95_g40_grant_paritesi.sql`.
  ⚠ Kural YALNIZ `public` şeması ve YALNIZ `postgres` sahipliğindeki nesneler için
  geçerlidir: `pg_default_acl`'de `postgres|storage` (r/f/S) ve `supabase_admin|public`
  (r/f/S) satırları sızıntıyı sürdürür — birincisine G40 bilinçli dokunmadı (§2.4 kapsam
  kararı), ikincisini `postgres` değiştiremez. Bekçinin 1 numaralı assert'i yalnız
  `defaclrole='postgres'` + `public` satırlarını ölçer; `public`'te başka sahiple doğan
  bir nesneyi 3 ve 4 numaralı assert'ler (sahiplik ön koşulu), sızıntılı hakkı ise
  5/7/8/14/19 numaralı assert'ler yakalar.
- (Y8-7, 2026-12-21) **Docker ve Supabase komut satırı aracı KULLANILMAZ** (K-Y8-3).
  `supabase/config.toml` silindi; `npx supabase …` komutları (`start`, `db reset`,
  `test db`, `db push`) hiçbir kapıya, brief'e ya da iş akışına yazılmaz (iş akışı için
  bekçi `apps/desktop/tests/ci-bekcisi.test.ts`). Migration'lar ve pgTAP programın kendi
  PostgreSQL'inde koşar: `apps/desktop` içinde `node arac/pgtap-kos.ts` (her koşu boş bir
  `ILKADIM_VERI` klasöründe kendi kümesini kurar). Sürüm pini dönemi (2.122.0) tarihçedir:
  teknik-mimari §12 ve §21.21.
- Yeni migration dosyasının zaman damgası, `supabase/migrations/` dizinindeki EN
  BÜYÜK damgadan BÜYÜK olmalıdır (bugün: `20261214100000`'den sonra — Y7-5 migration'ı). Damgalar
  takvimin önünde olabilir; takvim gününe göre değil, dizindeki son damgaya göre
  numara verilir — küçük damgalı bir dosya kurulu bilgisayarda kendinden büyük damgalı
  migration'lardan SONRA, yeni kurulumda ise ÖNCE uygulanır; iki kurulum farklı sırayla
  göç etmiş olur (program bekleyen dosyayı kayıtlı sürümlere bakarak seçer).
- (G107, 2026-10-08) **Yoruma satır numarası yazılmaz.** Başka bir dosyaya (ya da aynı
  dosyaya) atıf yapan yorum, satır numarası (`dosya.ts:NN`, `satır NN`, `:NN`, `LNN`)
  değil simge adı (`export function X`, `const Y`, anahtar / prop adı, `it('…')` /
  `describe('…')` adı, yorum başlığı, belge için Görev / madde başlığı) yazar — satır
  numarası her düzenlemede sürüklenir (G105-6 denetçisi 21, G107 envanteri 598 bayat ya
  da bayatlamaya açık atıf saydı). Tek istisna `supabase/migrations/` dosyalarına TAM
  adla (`20260814130000_g22_vasi_rpc.sql:NN`) atıf, aralık migration'ın satır sayısını
  aşmamak koşuluyla (G107-3, 2026-10-13: aşan aralık `asiyor`, işaretsiz sayılır — araç
  ve bekçi) — migration push sonrası değişmez;
  push ÖNCESİ düzenlenen migration'da numara kayar (G107'de 4 kayma bulundu), bu yüzden
  atıf migration'ın son düzenlemesinden SONRA yazılır ya da yazıldıktan sonra migration
  değişirse numara düzeltilir. Tarihsel atıf (silinmiş dosya / eski uygulama 4ff0a4c /
  kütüphane içi) numarayla kalabilir, ama aynı satırda işaret taşır: `o tarihte`,
  `eski uygulama, silindi`, `(o sürümde, <paket> <sürüm>)`. Zorlayıcı kapı:
  `apps/web/tests/satir-atif-bekcisi.test.ts` (`ESIK = 0`, `toBe(0)`; araç
  `.claude/araclar/satir-atif-tara.js --ozet` aynı sayımı verir). Kod satırındaki
  `it(` / `describe(` / `test(` başlık dizeleri de aynı kurala tabidir (G107-1,
  2026-10-12): bekçi onları yorumlardan AYRI sayar (`ESIK_BASLIK = 0`, `toBe(0)`;
  araç `--basliklar --ozet` aynı sayımı verir); öz-test başlıklarına atıf biçimi
  yazılmaz (bekçi kendi dosyasını da tarar). Belgeler (G107-2, 2026-10-13): canlı
  belgeler — `teknik-mimari.md` (§19 Karar Kaydı dışı), `CLAUDE.md`, `README.md`,
  `docs/*.md`, `docs/runbooks/`, `docs/superpowers/README.md`, `legal/`,
  `.github/` — aynı kurala tabidir; tarihli rapor / plan / spec / kontrol listesi / görev
  kartı / arşiv belgeleri (`docs/audit`, `docs/superpowers/{plans,specs,checklists}`,
  `docs/plans`, `docs/gorev-kartlari`) ve §19 satırları o günün kaydıdır —
  numara kalır, işaret gerekmez, ölçülmez. Bekçi belgeleri ayrı sayar (`ESIK_BELGE = 0`,
  `toBe(0)`; araç `--belgeler --ozet` aynı sayımı verir). `.github/` altındaki `*.yml` /
  `*.yaml` dosyaları da belge modunda taranır (G108-E3, 2026-10-14; YAML'da her satır yorum
  sayılır — `.github/workflows/*.yml` yorumlarındaki atıflar da bu kurala tabidir).

### Süreç
- Kod yazmadan önce planını sun ve onayımı bekle.
- Açık onayım olmadan commit ya da push yapma (2026-11-17).
- Şifre, anahtar, jeton gibi gizli değerleri hiçbir çıktıya yazma (2026-11-17).
- İş bitince `npm run build` ve varsa `npm run lint` çalıştır, çıktıyı göster.
- Denetim raporlarını docs/audit/ klasörüne yaz.
- Ayrı branch AÇMA — tüm iş `dev` dalında, her ayrı iş kendi commit'iyle (kullanıcı
  kararı 2026-08-20; eski `feat/gNN-kisa-ad` kuralı kaldırıldı). Görev numarası (GNN)
  commit mesajında taşınır.

### Bu Projeye Özel
- Uygulama adı: İLK ADIM PORTAL
- Alt başlık: Okul Yönetim Sistemi
- Kullanıcı rolü: tek rol — ekranda "Yönetici" (Y4 kapanışı, 2026-12-06). Uygulamaya
  kurucu (`owner`) ve yönetici (`admin`) hesapları girer. Öğretmen (`teacher`), muhasebe
  (`accounting`) ve veli (`parent`) için yazılmış politika, işlev ve izin Y5'te kalktı
  (2026-12-08); bu üç ad rol CHECK kısıtında ve `ROLES` / `ROLLER` sabitlerinde durur (silinmedi).
  `platform_admin` bayrağı Y3'te kalktı.
- Hedef kullanıcı teknik değil (okul yönetimi). Arayüz dili
  sade, jargonsuz ve Türkçe olmalı.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
