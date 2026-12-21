# Y7-4 — Kura: Sahne Modu ve tutanak (paket kartı)

> **DURUM:** ONAYLI 2026-12-14 — kullanıcı "Evet, onaylıyorum": kartın tamamı + K-Y7-20 (a), K-Y7-21 (a),
> K-Y7-22 (a) + A5 metinleri + silme / taşıma listeleri + G1 … G15 itirazsız. **Koşu 2026-12-15'te bitti:** dört paket
> kabul edildi, kapanış kapıları yeşil; kullanıcı onayıyla eklenen "çekilmiş kurada Sahne bağlantısı" işi de kabul
> edildi (ayrıntı "Koşu kaydı"). **KAPANDI 2026-12-15:** kullanıcı onayıyla ("Evet, commit at") tek yerel commit;
> push Y7 kapanışında.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.
> Bu kart hem plan hem brief kaynağıdır: "Ortak kurallar" her brief'e birebir girer.
>
> **Aşama planı:** `docs/superpowers/plans/2026-12-11-y7-yerel-karsiliklar-plani.md` (Y7-4 satırı, K-Y7-2 (a), Review
> Focus 4, silme listesi "Y7-4"). **Tasarım:** `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md`
> (§5 "Kura", K-YW-13). **Devirler:** Y7-2 (kura raporunun pencere testi; kura sayfasının masaüstü akışı) · Y6-4 G11
> (dışa giden isteğin ana süreçten ölçümü) · Y6-4 G15 (ana pencere kapanınca ikinci pencere) · Y6-3 G15 (görünürlük
> davranışı) · yol haritası §5 (`/lottery/results` taslak dalı).

**Hedef:** Bu koşunun sonunda (1) kura töreni, uygulamanın kendi ikinci penceresinde ("Sahne Modu") oynar; halka açık
kura sayfası, onu besleyen sunucu programı ve iki veritabanı işlevi yoktur; (2) Sahne penceresi ana pencere kapanınca
ve uygulama kilitlenince kapanır, F11 ile tam ekran olur, tören oynarken boşta kilidi devreye girmez; (3) çekiliş
internet varken drand ile, internet yokken ya da yanıtlar tutarsızken salon yoluyla tamamlanır ve bu iki yol gerçek
pencerede uçtan uca ölçülmüştür; (4) tutanakta ve sonuç çıktısında web adresi ve doğrulama kodu yoktur, kullanılan
yöntem yazılıdır.

**Yaklaşım:** Çekiliş motoru, kilit / çekim işlevleri ve tören oynatıcısı DEĞİŞMEZ. Halka açık sayfanın kodu silinmez,
taşınır: sayfa uygulama içi bir rotaya (`/lottery/sahne/:lotteryId`), bileşenleri `features/lottery/sahne/` altına
gider. Sayfanın veri kaynağı değişir: "kodu bilen herkes okur" kuralıyla çalışan iki işlev düşer, yerlerine aynı
gövdeyi taşıyan, kura kimliğiyle çağrılan ve yetki soran iki işlev gelir; aradaki sunucu programı (`lottery-verify`)
tümüyle silinir. Pencere tarafında yeni köprü kanalı AÇILMAZ: Sahne penceresi bugünkü "yeni sekmede aç" yoluyla
açılır; ana süreç yalnız üç kural ekler (ana pencereyle birlikte kapanma, F11, oynatım sırasında etkinlik bildirimi).

---

## Kanıt (2026-12-14, HEAD `95f342a5`)

| Konu | Ölçüm / okuma | Sonuç |
|---|---|---|
| Dışa giden istek nereden çıkar | `supabase/functions/_shared/beacon.ts` `beaconGetir`; `apps/desktop/src/cekirdek/ef-kabuk.ts` (programlar ana süreçte koşar) | İstek ana süreçten çıkar; pencerenin istek süzgecinden geçmez (Y6-4 Kanıt). `fetch` çağrı anında küresel addan çözülür (`secenekler.fetchFn ?? fetch`) |
| Canlı ölçüm (Node 24.18.0, bu bilgisayar) | geçmiş tur için iki aktarıcıya istek | `api.drand.sh` 200 / 936 ms · `drand.cloudflare.com` 200 / 115 ms · `beaconGetir` toplam 994 ms, imza 96 onaltılık hane. Yalnız tur numarası gider, kişisel veri gitmez |
| Gelecekteki tur | aynı iki aktarıcı | `api.drand.sh` 425 · `drand.cloudflare.com` 404 → `beaconGetir` hata sınıfı döner (çekim yapılmaz) |
| Masaüstünde kip | `apps/desktop/src/cekirdek/arka-uc.ts` program ortamı | Yalnız üç ad verilir (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`); `BEACON_MODE` verilmez → `manage-lottery` `'live'` kipinde koşar. `supabase/functions/.env` içindeki sınama kipi yalnız Docker yığınıdır |
| Salon yolu kuralı | `manage-lottery/sozlesme.ts` `beaconDaliSec`; katalog `lottery_draw` | Salon yolu yalnız "aktarıcı başarısız ∧ şimdi ≥ tören saati + 10 dk ∧ salon değeri verilmiş" iken. İşlev de aynı kapıyı taşır (`beacon_suresi_dolmadi`, `salon_gerekli`). Arayüz: `ceremony-dialog.tsx` salon panelini tören saatinden 10 dk sonra kendiliğinden açar |
| İmza tutanakta | `supabase/functions/lottery-report/index.ts` "Tören Kanıtları" bölümü | `Yöntem: …`, drand kipinde `Beacon imzası` ve `Beacon randomness` satırları ZATEN var (K-Y7-2 (a) karşılanmış; testle sabitlenir) |
| Tutanaktaki web adresleri | aynı dosya | Sonuç çıktısı: "Doğrulama kodu: … — kamuya açık /kura/… sayfasından bağımsız doğrulanabilir." · Tutanak "Doğrulama" bölümü: "Doğrulama kodu", "Kamuya açık sayfa: /kura/…", "Drand doğrulama bağlantısı: …" |
| Halka açık yüzey | `apps/web/src/routes/kura.tsx` (889 satır), `features/kura-public/` (10 dosya, 2 192 satır), `supabase/functions/lottery-verify/` (2 dosya), `20260829180000_g41_public_rpc.sql` (iki işlev) | İşlevler yalnız `service_role`'e açık, program hizmet anahtarıyla çağırır. Y7-2'den beri ağ geçidi `/functions/v1` çağrısında oturum ister |
| İki işlevi anan gövde | depo taraması (`lottery_public_`) | Tanım yalnız G41 migration'ında; üç Y3 migration'ı yalnız anar. pgTAP: yalnız `99_g41_public.sql` (46 anma, `plan(124)`). Arayüz: `features/kura-public/api.ts`, `features/lottery/api.ts` (`fetchLotteryPublicStatus`) |
| Sahne bugün nasıl açılıyor | `routes/lottery/draw.tsx` iki bağlantı (`target="_blank"`); `apps/desktop/src/ana/pencere.ts` `setWindowOpenHandler` | Uygulama içi adres ikinci uygulama penceresinde açılır; orada da oturum vardır (`panel.spec.ts` "yeni sekmede aç") |
| Kilitlenince | `apps/desktop/src/ana/giris.ts` `kilitle` | İkincil pencereler `destroy()` edilir (`kilit.spec.ts` L-10) |
| Ana pencere kapanınca | Y6-4 kartı koşu kaydı (G15 ölçümü); `giris.ts` ana pencere `closed` dinleyicisi | Bağlantıyla açılan ikinci pencere ve arka uç AÇIK kalır — bu koşuda kural eklenir |
| Tam ekran | `giris.ts` `Menu.setApplicationMenu(null)`; depo taraması (`setFullScreen`, `before-input-event`) | Menü yok, tam ekran yolu yok; sayfa da tam ekran API'si kullanmıyor |
| Boşta kilidi × tören | `onyukleme.cts` etkinlik dinleyicisi (`keydown`, `pointerdown`, `pointermove`, `wheel`; 5 sn'de bir bildirim); `cekirdek/kilit/bosta.ts` (5 / 10 / 15 / 30 dk, varsayılan 10); `packages/shared/src/lottery-ceremony.ts` `TOPLAM_MAX_MS` = 10 dk | Tören girdisiz 10 dakikaya dek sürebilir → 5 ve 10 dakikalık ayarda kilit törenin ortasında Sahne penceresini kapatır |
| Görünürlük | `kura-public/components/sahne.tsx` `visibilitychange` dinleyicisi | Tek tüketici; pencere gizlenip görünür olunca duvar saatine yeniden hizalar. Electron'da gizle / göster ölçümü bu koşuda yapılır (Y6-3 G15) |
| Aday kartı | `features/lottery/components/aday-karti.tsx` `kartUrl` | `window.location.origin + '/kura/<kod>'` — masaüstünde `app://…` adresi basılır (veliye anlamsız) |
| Yayın süresi ayarı | `features/lottery/components/lottery-meta-dialog.tsx` | Onaylı kurada halka açık sayfanın süresini kısaltan alan; sayfa kalkınca işlevsiz |
| Program ve kanal sayıları | `apps/desktop/tests/arka-uc.test.ts`, `ef-kabuk.test.ts`, `apps/web/tests/ef-cors-guard.test.ts` (16 program); `apps/desktop/src/ana/kopru-kanallari.ts` (20 kanal) | Program 16 → 15; kanal sayısı DEĞİŞMEZ |
| Rota bekçileri | `apps/web/tests/appshell-lazy-guard.test.ts`, `tests/routes/router-giris-sonrasi-kapi-guard.test.ts`, `tests/h1-parite-guard.test.ts`, `tests/design-guard.test.ts` | Dördü `/kura/:kod` rotasını ya da eski dosya yolunu çapa alır → P3 listesinde |
| Tabanlar (Y7-3 kapanışı) | Y7-3 kartı "Koşu kaydı" | Masaüstü vitest 73 dosya / 1 160 test · e2e 103 · duman `DUMAN_OK` · gömülü pgTAP 116 dosya / 4 952 iddia · parite `PARITE_OK kume=0 govde=0 bilinenDisi=0` · web vitest 413 / 7 445 · `check:bundle` 248,04 KB / 296 KB |

---

## Kullanıcı kararları (alındı 2026-12-14)

- **K-Y7-20 (a) — Doğrulama kodu her yerden kalkar.** Kod ve web adresi aday kartından, kura ekranlarından, tutanaktan
  ve sonuç çıktısından kalkar. Aday kartında aday numarası ve tören notu kalır. `lotteries.verify_code` sütunu
  veritabanında durur (silinmez, üretimi değişmez).
- **K-Y7-21 (a) — F11 ile tam ekran.** Yalnız Sahne penceresinde F11 tam ekranı açar / kapatır, Esc çıkar; ekranda
  kısa ipucu görünür.
- **K-Y7-22 (a) — Tören sürerken kilitlenmez.** Tören oynatımı sürdüğü sürece uygulama "kullanılıyor" sayılır;
  oynatım bitince ya da duraklatılınca boşta sayacı yeniden işler. Elle kilitleme her zaman çalışır.

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **G1 — Veri kaynağı: iki yeni işlev, program yok.** `lottery_public_status` ve `lottery_public_payload` düşer;
  yerlerine `lottery_sahne_durum` ve `lottery_sahne_yuk` gelir (A1). Arayüz bunları doğrudan `supabase.rpc` ile
  çağırır; `supabase/functions/lottery-verify/` klasörü tümüyle silinir (onaylı planın silme listesi).
- **G2 — Gövde kopyalanır, yeniden yazılmaz.** Yeni iki işlevin gövdesi düşen işlevlerin KATALOGDAKİ gövdesinden
  alınır (`pg_get_functiondef`; migration metninden değil) ve yalnız A1'deki dört fark uygulanır. Kişisel veri
  disiplini ve "taslakta aday listesi sorgulanmaz" kapısı aynen korunur. Eski biçim (v1) uyum dalı da aynen kalır
  (yerelde erişilemez; temizliği bu koşunun işi değil).
- **G3 — Sahne sayfası bugünkü sahne görünümüdür.** Sayfa her zaman sahne kipinde çizilir; `?sahne=1` parametresi,
  "Sahne modu" aç / kapat düğmeleri ve "süresi doldu" (410) ekranı kalkar. Öbür her şey (hazırlanıyor, duyuru, tören,
  sonuç, kanıt kartı, zaman çizelgesi, bağımsız doğrulama rozeti) bugünkü hâliyle taşınır.
- **G4 — Taşıma `git mv` ile.** A4'teki taşıma tablosundaki çiftler `git mv` ile taşınır (geçmiş izlenebilsin);
  içerik değişikliği Edit ile. Silinecek dosyalar `git rm` ile. Başka git komutu yok.
- **G5 — Yeni köprü kanalı yok.** Kanal kümesi 20'de kalır; `packages/shared/src/masaustu-kopru.d.ts` değişmez.
  Etkinlik bildirimi sayfanın yolladığı DOM olayıyla (A3) bugünkü `ilkadim:etkinlik` kanalından geçer.
- **G6 — Ana pencere kuralı sayfadan açılan pencereleri kapsar.** Ana pencere kapanınca uygulama sayfasından açılmış
  bütün pencereler (Sahne dahil, iç içe açılanlar dahil) kapatılır; ardından bugünkü `window-all-closed` yolu
  uygulamayı ve arka ucu durdurur. Ana süreçte doğrudan yaratılan pencereler (test yardımcısı) kuralın dışındadır.
- **G7 — Tutanakta web adresi 0.** Drand tur bağlantısı da kalkar; yerine zincir adı ve tur numarası yazılır (imza ve
  rastgelelik değeri "Tören Kanıtları" bölümünde zaten yazılı). On bölüm başlığı değişmez. Kura ekranındaki
  "drand turunu görüntüle" bağlantısı KALIR (varsayılan tarayıcıda açılır; kâğıda basılmaz).
- **G8 — Yayın süresi ayarı kalkar.** `lottery-meta-dialog.tsx` içindeki yayın süresi alanı, istemci
  `updateLotteryMeta` girdisindeki `publicUntil` ve ilgili metinler silinir. Sunucu programının aynı adlı isteğe
  bağlı girdisi ve `lotteries.public_until` sütunu dokunulmadan kalır.
- **G9 — Satır türü alanları kalır.** `features/lottery/api.ts` kura satırı türündeki `verifyCode` ve `publicUntil`
  alanları kalır (sütunlar duruyor; veri dışa aktarma paketi ham sütunları döker). Yalnız gösterim ve çağrı kalkar.
- **G10 — Salon kuralı değişmez.** İnternet yokken salon paneli bugünkü gibi tören saatinden 10 dakika sonra açılır;
  süre kısaltılmaz (işlevdeki kapı da aynı).
- **G11 — Aktarıcı sahtesi yalnız testte, ürüne sınama yüzeyi eklenmez.** Pencere testi ana süreçte
  `globalThis.fetch` işlevini sarar (iki aktarıcı adresi sahtelenir, gerisi olduğu gibi geçer). Ürün koduna kip,
  bayrak ya da ortam değişkeni EKLENMEZ; masaüstünde `BEACON_MODE` verilmediği testle sabitlenir.
- **G12 — Görünürlük ölçülür, davranış değiştirilmez.** Sahne penceresi gizlenip gösterilir, sonuç ölçüm satırı
  olarak rapora yazılır. Tören bozuluyorsa işçi düzeltmez; lidere taşır.
- **G13 — Web uçtan uca testi dokunulmadan kalır.** `apps/web/e2e/kura-kabul.spec.ts` kalkan sayfaya bağlı adımlar
  taşır; Docker yığını ister ve Y7 kapısı değildir. Y7-7 taşıma tablosuna "masaüstü `kura.spec.ts` kapsıyor" girdisi
  olarak devredilir.
- **G14 — `teknik-mimari.md` bu koşuda değişmez.** Kura bölümlerinin yerel düzene göre yeniden yazımı Y7 kapanış
  belgelerindedir (Y7-3 ile aynı düzen).
- **G15 — pgTAP dosya adı ve sayısı korunur.** `99_g41_public.sql` yerinde yeniden yazılır (116 dosya değişmez);
  iddia sayısı değişir ve gerekçesi raporda tabloyla verilir.

---

## Arayüzler (paketler arası sözleşme; imzalar bağlayıcı)

### A1 — Veritabanı işlevleri (P1 yazar; P3 çağırır; P4 uçtan uca ölçer)

```sql
public.lottery_sahne_durum(p_lottery_id uuid) returns jsonb   -- eski lottery_public_status
public.lottery_sahne_yuk(p_lottery_id uuid)   returns jsonb   -- eski lottery_public_payload
```

- İkisi de `security definer`, `stable`, `set search_path` eski işlevdeki değerle.
- Düşen işlevin katalog gövdesine göre YALNIZ dört fark:
  1. Kura `verify_code = p_kod` ile değil `id = p_lottery_id` ile bulunur. Satır yoksa ya da kura hiç kilitlenmemiş
     taslaksa (eski `kod_bulunamadi` koşulu) hata adı `kura_bulunamadi`.
  2. Kura bulunduktan hemen sonra yetki kapısı eklenir: `lottery.manage` izni yoksa `raise exception 'yetkisiz'`.
     İfade GÜNCEL katalogdaki `lottery_lock` gövdesinin yetki satırından alınır (kuruluş, kura satırının
     `organization_id` değeridir); Y0 dökümündeki biçimi
     `public.role_can(coalesce(public.current_role(v_org), ''), 'lottery.manage')` idi.
  3. Süre kapısı (`public_until` geçmişse `kod_suresi_doldu`) kalkar.
  4. Hata adı `kod_bulunamadi` → `kura_bulunamadi`.
- Dönen JSON'un anahtar kümesi eski işlevle AYNIDIR (P3 eşleyicileri değişmeden çalışır).
- Haklar: `revoke all … from public, anon, authenticated;` + `revoke all … from service_role;` +
  `grant execute … to authenticated;` (G40; hizmet rolü çağırmaz).
- Düşenler: `drop function public.lottery_public_status(text);` `drop function public.lottery_public_payload(text);`

### A2 — Sahne rotası (P3 yazar; P2 ve P4 kullanır)

- Yol: `/lottery/sahne/:lotteryId` — sabit önek `/lottery/sahne/`.
- Oturum ve kuruluş ister (yönlendirme korumalarının içinde), uygulama kabuğunun (kenar çubuğu, üst çubuk) DIŞINDA
  çizilir.
- Açılış: `routes/lottery/draw.tsx` içindeki tek bağlantı — `to={`/lottery/sahne/${lottery.id}`}`,
  `target="_blank"`, `rel="noreferrer"`, metin `kilit.sahneModu`.
- İstemci katmanı (`features/lottery/sahne/api.ts`): `fetchKuraStatus(lotteryId: string): Promise<KuraStatus>` ve
  `fetchKuraPublicPayload(lotteryId: string): Promise<KuraPublicPayload>` — adlar ve dönüş türleri değişmez, girdi
  kod yerine kura kimliğidir, içeride `supabase.rpc` çağrılır. `draw.tsx` sunucu saati sapması için
  `fetchKuraStatus(lottery.id)` kullanır; `features/lottery/api.ts` içindeki `fetchLotteryPublicStatus` ve iki türü
  silinir.

### A3 — Etkinlik olayı (P3 yollar; P2 dinler)

- Olay adı: `ilkadim-etkinlik` (DOM olayı, `window` üzerinde, `new Event('ilkadim-etkinlik')`).
- `Sahne` bileşeni oynatım sürerken (`oynatiliyor` doğruyken) olayı hemen ve ardından 30 saniyede bir yollar;
  duraklatılınca ve oynatım bitince yollamaz.
- Ön yükleme betiği (`onyukleme.cts`) olayı dört girdi olayıyla aynı listeye ekler; bildirim bugünkü 5 saniyelik
  seyreltmeyle `ilkadim:etkinlik` kanalından gider.

### A4 — Taşıma tablosu (P3; `git mv`)

| Eski yol | Yeni yol |
|---|---|
| `apps/web/src/routes/kura.tsx` | `apps/web/src/routes/lottery/sahne.tsx` |
| `apps/web/src/features/kura-public/api.ts` | `apps/web/src/features/lottery/sahne/api.ts` |
| `apps/web/src/features/kura-public/dogrulama.ts` | `apps/web/src/features/lottery/sahne/dogrulama.ts` |
| `apps/web/src/features/kura-public/messages.ts` | `apps/web/src/features/lottery/sahne/messages.ts` |
| `apps/web/src/features/kura-public/components/aday-listesi.tsx` | `apps/web/src/features/lottery/sahne/components/aday-listesi.tsx` |
| `apps/web/src/features/kura-public/components/kanit-karti.tsx` | `apps/web/src/features/lottery/sahne/components/kanit-karti.tsx` |
| `apps/web/src/features/kura-public/components/sahne-hata-siniri.tsx` | `apps/web/src/features/lottery/sahne/components/sahne-hata-siniri.tsx` |
| `apps/web/src/features/kura-public/components/sahne.tsx` | `apps/web/src/features/lottery/sahne/components/sahne.tsx` |
| `apps/web/src/features/kura-public/components/sonuc-listesi.tsx` | `apps/web/src/features/lottery/sahne/components/sonuc-listesi.tsx` |
| `apps/web/src/features/kura-public/components/taahhut-karti.tsx` | `apps/web/src/features/lottery/sahne/components/taahhut-karti.tsx` |
| `apps/web/src/features/kura-public/components/zaman-cizelgesi.tsx` | `apps/web/src/features/lottery/sahne/components/zaman-cizelgesi.tsx` |
| `apps/web/tests/routes/kura.test.tsx` | `apps/web/tests/routes/lottery-sahne.test.tsx` |
| `apps/web/tests/features/kura-public/aday-listesi-kart.test.tsx` | `apps/web/tests/features/lottery-sahne/aday-listesi-kart.test.tsx` |
| `apps/web/tests/features/kura-public/aday-listesi.test.tsx` | `apps/web/tests/features/lottery-sahne/aday-listesi.test.tsx` |
| `apps/web/tests/features/kura-public/api.test.ts` | `apps/web/tests/features/lottery-sahne/api.test.ts` |
| `apps/web/tests/features/kura-public/sonuc-listesi-kart.test.tsx` | `apps/web/tests/features/lottery-sahne/sonuc-listesi-kart.test.tsx` |
| `apps/web/tests/features/kura-public/sonuc-listesi.test.tsx` | `apps/web/tests/features/lottery-sahne/sonuc-listesi.test.tsx` |

### A5 — Metinler (BİREBİR; kart onayıyla onaylanmış sayılır)

| Yer | Bugün | Yeni |
|---|---|---|
| Aday kartı (`LOTTERY_METIN.adayKarti`) | `baglanti: 'Doğrulama Bağlantısı'` + adres satırı | Anahtar ve adres satırı silinir |
| Aday kartı | `dogrulaNotu: 'Törende yayımlanan sonucu bu bağlantıdan aday numaranızla doğrulayabilirsiniz.'` | Anahtar `torenNotu` olur: `'Kura töreninde sonuçlar aday numarasıyla açıklanır. Bu kartı törene kadar saklayın.'` |
| Aday kartı "Kopyala" metni | `kopyalananMetin(candidateNo, url)` | `kopyalananMetin(candidateNo)` — adres cümlesi çıkar, yerine `torenNotu` girer |
| Kura ekranı (`kilit`) | `dogrulamaKodu`, `dogrulamaLinki` | İki anahtar ve iki öğe silinir (sonuç ekranındaki `dogrulamaKodu` da) |
| Kilidi aç uyarısı | `'Kilit açma kodu ve gerekçesi kamuya açık sayfada HERKESE görünür.'` | `'Kilit açma gerekçesi Sahne Modu ekranında ve tutanakta görünür.'` |
| Sahne klavye ipucu (masaüstünde, bugünkü ipucunun yanında) | — | Yeni anahtar `toren.tamEkranIpucu`: `'F11: tam ekran · Esc: tam ekrandan çık'` |
| Sonuç çıktısı, imzalardan önceki satır | `Doğrulama kodu: … — kamuya açık /kura/… sayfasından bağımsız doğrulanabilir.` | `Yöntem: <beaconModeLabel>` (tutanaktaki satırla aynı ifade) |
| Tutanak "Doğrulama" bölümü (üç satır) | `Doğrulama kodu: …` · `Kamuya açık sayfa: /kura/…` · `Drand doğrulama bağlantısı: …` | Drand kipinde: `Rastgelelik kaynağı: drand <beacon_chain> zinciri, tur <beacon_round>.` · Salon kipinde: `Rastgelelik kaynağı: salonda üretilen değer (Tören Kanıtları bölümünde yazılıdır).` · İki kipte de ardından: `Bu tutanaktaki özetler ve rastgelelik değeriyle çekiliş bağımsız olarak yeniden hesaplanabilir.` |

**P1 dosya listesi eki (kullanıcı onayı 2026-12-14, "Evet, güncellesin"; P1 sorusu üzerine):** `lottery-verify`
silinince dört bekçi testinin sayım tabanı tutmuyor; kart yazımındaki tarama bunları kaçırmıştı. Yalnız sayı ve onu
anlatan yorum / başlık değişir, ürün kodu ve başka iddia değişmez: `apps/web/tests/abonelik-kalinti-bekcisi.test.ts`
(taban 37 → 35) · `apps/web/tests/sentry-import-bekcisi.test.ts` (37 → 35) ·
`apps/web/tests/ef-supabase-js-surum-paritesi.test.ts` (`TABAN` 20 → 19) ·
`apps/web/tests/shared/inter-font-bekcisi.test.ts` (16 → 15).

**İkinci ek (kullanıcı onayı 2026-12-14, "Evet, onaylıyorum"; P2 raporu üzerine):** (1) P1 dosya listesine
`apps/desktop/tests/e2e/yardimci/sablon.ts` eklendi — yalnız `BEKLENEN_PROGRAM` 16 → 15 ve onu anlatan yorum (yardımcı,
derlenmiş program sayısı tutmazsa bütün pencere testlerini reddediyor; kartta hiç geçmiyordu). (2) P4 kabul tablosu
KR-7'ye iddia eklendi: kilit ile ana pencere kapanışı aynı ana denk gelince süreç 0 koduyla çıkar, `arka-uc-durdu`
tam 1, hata günlüğü 0 (önce kırmızı: `giris.ts` düzeltmesi geçici olarak geri alınmış kopyada ya da P2'nin kaydettiği
`TypeError` çıktısıyla).

**A5 eki ve G3 açıklaması (lider kararı 2026-12-14, P3 sorusu üzerine; dosya listesi ve kabul ölçütü değişmedi):**

- G3 açıklaması: bugünkü sahne kipi çekilmiş kurada başlığı, sonuç listesini, yedek çağrı bölümünü, kanıt kartını ve
  zaman çizelgesini hiç çizmiyordu (bunlara kipten çıkış düğmesiyle ulaşılıyordu). Düğme kalktığı için: oynatım
  sürerken gizli kalırlar; oynatım bitince ya da tören oynatılamayınca sahnenin altında görünürler; baştan
  oynatılınca yeniden gizlenirler.
- Üç ek metin (K-Y7-20'nin sonucu): Sahne `bulunamadi.aciklama` → `'Bu adres geçerli bir kuraya karşılık gelmiyor.
  Sahne Modu ekranını Kura sayfasındaki düğmeden açın.'` · Sahne `hatalar.gecersiz_girdi` → `'Kura adresi geçersiz
  görünüyor.'` · kura ekranı `cekim.kilitle.aciklama` içindeki "ama bu kod adaylara HERKESE AÇIK olur" bölümü →
  `'ama kilit açma gerekçesi Sahne Modu ekranında ve tutanakta görünür'`.

**A5 ikinci eki (lider kararı 2026-12-14, P3 raporu üzerine):** sayfa artık halka açık olmadığı için üç metin daha —
Sahne `toren.tohum.aciklama` → `'Kilit anında üretilen gizli sayı açıklandı — bu bilgisayar çekilişi bu sayıyla
yeniden üretiyor.'` · Sahne `toren.dogrulama.hataAciklama` başındaki "Kamu verisiyle" → "Kayıtlı verilerle" ·
`lottery/messages.ts` `karsilanamayanlar.aciklama` → `'Kişi bazlı gerekçeler yalnız yetkili personele görünür;
tutanakta yer almaz.'` (gerekçeler personel raporunda da yer aldığı için "yalnız bu ekranda" yazılmadı).

**P2 sapmaları (lider kabulü 2026-12-14; kanıt P2 raporu + liderin `git diff` okuması):**

- G6 öncülü yanlıştı: Y6-4 ölçümü pencere listesinin ilk öğesini ana pencere sanmış ve ikinci pencereyi kapatmıştı.
  Değişmemiş HEAD'de ana pencere kapanınca sayfadan açılan pencereyi Electron zaten yok ediyor. Bu yüzden pencere
  izleme kodu yazılmadı; kural `setWindowOpenHandler` yanıtında açıkça yazıldı (`outlivesOpener: false`) ve G15
  testiyle sabitlendi. G15'in "önce kırmızı"sı HEAD'de elde edilemez; kanıt, seçenek `true` yapılmış kopyadaki
  kırmızıdır (`kalanPencere: 1`).
- Basılı tutulan F11 tam ekranı bir kez değiştirir (`isAutoRepeat`): kartta yoktu, titremeyi önler, kabul.
- Kilit ile ana pencere kapanışı aynı anda: `giris.ts` `kilitle` yok olmuş içerikte gezinti geçmişini temizlemeye
  çalışıp günlüğe hata yazıyordu; içerik nesnesinin kendisi denetlenerek düzeltildi (kalıcı testi P4 KR-7'ye).

---

## Ortak kurallar (her brief'e birebir girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine dokun;
  başka dosya gerekiyorsa ya da kart belirsizse tahmin yürütme — dur ve lidere sor.
- Depo dosyalarını yalnız Edit / Write aracıyla değiştir; scratchpad serbest. Depo dosyası için Bash heredoc ile
  taslak YAZMA, `sed -i` KULLANMA. İzinli git komutları yalnız paketinde adı geçen dosyalar için `git mv` ve
  `git rm`. Commit, dal değişimi, push, `npm install`, `supabase db reset`, `supabase test db`, `electron-builder`
  ve `graphify update` KOŞMA. `apps/web` içinde `npm run build` yalnız brief açıkça izin veriyorsa koşulur. Alt ajan
  ya da yeni oturum başlatma.
- Kod sorusunda ilk `grep`'ten önce `graphify query "<soru>"` koş (depo kökünden); ham dosyayı yalnız grafiğin ya da
  kartın işaret ettiği yer için oku.
- `apps/desktop` kuralları: TypeScript, göreli ithaller `.ts` uzantısıyla; `enum`, `namespace`, kurucu parametre
  özelliği yok; yeni npm paketi yok. Electron yalnız `node arac/electron-kos.ts` ya da test yardımcısıyla ve
  `ILKADIM_VERI` (mutlak, yalnız ASCII, boş ya da o koşuya ait geçici klasör) verilerek açılır; paketlenmiş
  `IlkAdim.exe` ASLA çalıştırılmaz.
- Çekiliş motoru (`lottery_engine`, `lottery_shuffle`), `lottery_lock`, `lottery_draw`, `lottery_set_stage`,
  `supabase/functions/manage-lottery/` ve `supabase/functions/_shared/beacon.ts` yalnız OKUNUR. Ürün koduna sınama
  kipi, bayrak ya da ortam değişkeni EKLENMEZ.
- Önce test: her davranış için test önce KIRMIZI görülür, sonra geçirilir. Kabul tablosunda "önce kırmızı" yazan her
  satır için raporda o senaryonun kırmızı çıktısının özeti AYRI AYRI yer alır.
- Belirteç, anahtar, parola, imzalı adres, nesne yolu, öğrenci ve veli adı günlüğe, test çıktısına ve rapora
  YAZILMAZ; yalnız sayı, durum kodu, hata adı ve süre yazılır.
- Arayüzde görünen her metin i18n nesnesinden gelir. Yoruma ve test başlığına satır numarası yazılmaz; simge adı
  yazılır. Test kimlikleri `KR-1` biçimindedir (harften sonra tire).
- Tasarım sistemi: ham hex renk, rastgele ölçü, `dark:` öneki, ham `<button>` / `<input>` yok; yalnız
  `components/ui/` bileşenleri. Arayüzde rol ya da izin soran kod YAZILMAZ.
- Windows dosyalarını yalnız kendi yarattığın geçici klasörlerde değiştir (`os.tmpdir()` altında); `C:\ProgramData`
  altına hiçbir şey yazma. Bilgisayarın saatini ve disk şifrelemesi durumunu değiştiren komut KOŞMA.
- Başlattığın her süreci kapat; koşu sonunda `tasklist` ile `electron.exe`, `postgres.exe`, `postgrest.exe`
  süreçlerinin kalmadığını göster (başka paketin koşan testine ait süreçleri öldürme; süreç numarasıyla ayır). Bir
  test yalnız zaman aşımıyla düşerse bir kez yeniden koş ve rapora yaz.
- Bitince `apps/desktop` içinde `npm run typecheck`, `npm run lint` ve hedefli `npx vitest run <dosya>` koş
  (`apps/web` paketi: `npx tsc --noEmit`, `npm run lint`, hedefli vitest). `tsc` başka paketin yarım işinden hata
  verirse o dosyaya dokunma, raporla. Satır atıf aracını depo KÖKÜNDEN koş:
  `node .claude/araclar/satir-atif-tara.js --ozet`, `--basliklar --ozet`, `--belgeler --ozet` → `"isaretsiz":0`.
- Rapor: değişen / taşınan / silinen dosyaların tam listesi · kabul tablosundaki her satır için komut + çıktı özeti ·
  kırmızı görülen testler (senaryo başına) · karttan sapma (varsa, gerekçesiyle) · kapsam dışı bulgular.

---

## P1 — Veritabanı işlevleri, program sökümü ve tutanak metni (Opus 5.5, efor `high`; Evre A)

**İş:** A1'deki iki işlevi yaratan ve eski ikisini düşüren migration · pgTAP dosyasının yeni işlevlere göre yeniden
yazımı · `lottery-verify` programının silinmesi · tutanak ve sonuç çıktısı metinleri (A5 son iki satır) · program
sayısını ve oturumsuz çağrıyı ölçen testler.

**Dosyalar:**
- Yarat: `supabase/migrations/20261213100000_y7_sahne_islevleri.sql` (başta geri alma yorumu: yeni iki işlev düşer,
  eski ikisi `20260829180000_g41_public_rpc.sql` içindeki iki tanım bloğu ve hak satırlarıyla geri gelir)
- Değiştir: `supabase/tests/database/99_g41_public.sql`
- Sil (`git rm`): `supabase/functions/lottery-verify/index.ts`, `supabase/functions/lottery-verify/sozlesme.ts`,
  `apps/web/tests/features/lottery-verify-sozlesme.test.ts`
- Değiştir: `supabase/config.toml` (yalnız `[functions.lottery-verify]` bloğu çıkar)
- Değiştir: `supabase/functions/lottery-report/index.ts` (A5'in son iki satırı; kura satırı türünden ve `select`
  listesinden `verify_code` çıkar), `supabase/functions/lottery-report/sozlesme.ts` (yalnız kullanılmaz kalan
  `drandRoundUrl`)
- Değiştir (test): `apps/web/tests/features/lottery-report-metin.test.ts`, `apps/web/tests/ef-cors-guard.test.ts`,
  `apps/web/tests/platform-kimlik-kalinti-bekcisi.test.ts` (yalnız "yaşayan adlar" listesindeki iki ad yeni iki
  adla değişir), `apps/desktop/tests/arka-uc.test.ts`, `apps/desktop/tests/ef-kabuk.test.ts`
- Koşullu: `supabase/tests/database/95_g40_grant_paritesi.sql` — yalnız liste / sayım iddiası yeni iki işlev yüzünden
  düşerse ve yalnız o iddia. Başka bir pgTAP dosyasında sayım / liste iddiası düşerse dur, lidere bildir.

**Arayüz:** Üretir — A1. Tüketir — yok.

**Yöntem notları:** Gövdeler katalogdan alınır: gömülü yığın geçici kökte kurulur ve
`select pg_get_functiondef('public.lottery_public_status(text)'::regprocedure)` (ve `…payload(text)`) okunur; Y0
dökümü bu iki işlev için BAYATTIR (Y3 öncesi), kullanılmaz. `not in (alt sorgu)` yazılmaz. pgTAP gömülü koşucuyla
koşulur (`node arac/pgtap-kos.ts`, `ILKADIM_VERI` + iki `--beklenen` bayrağı); Docker yığınına dokunulmaz.

| # | Kabul ölçütü | Komut | Beklenen |
|---|---|---|---|
| P1-1 | İki yeni işlev var, ikisi düşmüş, haklar A1'deki gibi | `99_g41_public.sql` içinde `has_function` / `hasnt_function` ve hak iddiaları | `authenticated` çağırır; `anon`, `public`, `service_role` çağıramaz; eski iki ad katalogda yok |
| P1-2 | Son-gövde taraması (önce kırmızı: migration'dan önce) | aynı dosyada iddia: `public` şemasındaki `prokind = 'f'` işlevlerden gövdesi `lottery_public_(status\|payload)` anan sayısı | 0 |
| P1-3 | Olumlu yol: kuruluş sahibi dört durumda (kilidi açılmış taslak, kilitli, çekilmiş, onaylı) durum ve yük alır | aynı dosya | anahtar kümesi eski işlevle aynı; taslakta aday listesi / sonuç YOK; çekilmişte açıklama kümesi var |
| P1-4 | Olumsuz yol (önce kırmızı) | aynı dosya | üyeliği olmayan oturumlu kullanıcı → `yetkisiz` · uydurma kimlik → `kura_bulunamadi` · hiç kilitlenmemiş taslak → `kura_bulunamadi` |
| P1-5 | Süre kapısı yok | aynı dosya: `public_until` geçmişe çekilir | yük yine döner, hata yok |
| P1-6 | Kişisel veri disiplini taşındı | aynı dosya: eski dosyadaki ad / doğum tarihi / kimlik no / telefon / başvuru kimliği yokluğu iddiaları | hepsi geçer; raporda eski 124 iddianın "taşındı / kalktı (neden)" tablosu |
| P1-7 | Gömülü pgTAP bütünü | `apps/desktop` içinde `node arac/pgtap-kos.ts --beklenen-dosya 116 --beklenen-iddia <4952 − 124 + yeni plan>` | koşucunun başarı satırı; yeni toplam raporda |
| P1-8 | Program sayısı 15 | `npx vitest run tests/ef-kabuk.test.ts tests/arka-uc.test.ts` (`apps/desktop`) · `npx vitest run tests/ef-cors-guard.test.ts` (`apps/web`) | yeşil; 16 → 15; "gövdesi boş POST" testinde 15 programın hepsi 401 |
| P1-9 | Oturumsuz kura çağrısı (önce kırmızı) | `arka-uc.test.ts`: yalnız `apikey` ile `POST /rest/v1/rpc/lottery_sahne_durum` | 401 · aynı testte oturumla uydurma kimlik → programsız, işlevin kendi `kura_bulunamadi` yanıtı · oturumla `/functions/v1/lottery-verify` → kabuğun "bilinmeyen program" yanıtı (200 değil) |
| P1-10 | Program ortamında kip yok | `ef-kabuk.test.ts` ya da `arka-uc.test.ts`: programlara verilen ortam adları | tam olarak üç ad; `BEACON_MODE` yok |
| P1-11 | Tutanak ve sonuç çıktısı metni (önce kırmızı) | `npx vitest run tests/features/lottery-report-metin.test.ts` (`apps/web`) + `grep -c "kura/\|Doğrulama kodu\|Kamuya açık sayfa\|drandRoundUrl\|verify_code" supabase/functions/lottery-report/index.ts` | yeşil; `grep` 0; A5'teki satırlar birebir; on bölüm başlığı değişmedi |
| P1-12 | Tür ve biçim | `npm run typecheck` + `npm run lint` (`apps/desktop`); `npx -y deno@2.9.6 check supabase/functions/lottery-report/index.ts` | hata 0 |

---

## P2 — Pencere kuralları: ana pencereyle kapanma, F11, etkinlik olayı (Opus 5.5, efor `high`; Evre A)

**İş:** G6 (ana pencere kapanınca sayfadan açılan pencereler kapanır) · K-Y7-21 (yalnız Sahne adresinde F11 tam
ekranı açar / kapatır, Esc çıkar) · A3'ün dinleyen yanı.

**Dosyalar:**
- Değiştir: `apps/desktop/src/ana/kurallar/pencere.ts`, `apps/desktop/src/ana/pencere.ts`,
  `apps/desktop/src/ana/giris.ts`, `apps/desktop/src/onyukleme/onyukleme.cts`
- Değiştir (test): `apps/desktop/tests/kural-pencere.test.ts`, `apps/desktop/tests/ana-bekcisi.test.ts` (yalnız ön
  yükleme olay listesi iddiası gerekiyorsa), `apps/desktop/tests/e2e/panel.spec.ts` (yalnız "ikinci pencere (G15)"
  testi: ölçümden iddiaya çevrilir)

**Arayüz:** Tüketir — A2 (önek), A3 (olay adı). Üretir — `kurallar/pencere.ts` içinde saf iki işlev:

```ts
export const SAHNE_YOLU_ONEKI = '/lottery/sahne/';
export function sahneAdresiMi(adres: string): boolean;            // uygulama kökeni ∧ yol önekle başlar
export type TamEkranKarari = 'ac' | 'kapat' | 'yok';
export function tamEkranKarari(g: { tus: string; tur: string; adres: string; tamEkran: boolean }): TamEkranKarari;
// F11 keyDown ∧ Sahne adresi → tamEkran ? 'kapat' : 'ac' · Escape keyDown ∧ Sahne adresi ∧ tamEkran → 'kapat' · gerisi 'yok'
```

**Yöntem notları:** Tuş, sayfadan açılan pencerenin `before-input-event` olayında yakalanır; karar `'yok'` değilse
olay sayfaya geçmez. Kapanış yarışları adıyla ele alınır: (a) ana pencere kapanırken Sahne tam ekrandaysa, (b) kilit
ile ana pencere kapanışı aynı anda gelirse, (c) Sahne penceresi zaten yok edilmişse — üçünde de hata günlüğü 0.

| # | Kabul ölçütü | Komut | Beklenen |
|---|---|---|---|
| P2-1 | `sahneAdresiMi` ve `tamEkranKarari` (önce kırmızı) | `npx vitest run tests/kural-pencere.test.ts` | Sahne adresi + F11 → `'ac'` / `'kapat'`; başka uygulama adresi, dış adres, `keyUp`, başka tuş → `'yok'`; Esc yalnız tam ekrandayken `'kapat'` |
| P2-2 | Ön yükleme olay listesi | `grep -c "ilkadim-etkinlik" apps/desktop/src/onyukleme/onyukleme.cts` + `npx vitest run tests/ana-bekcisi.test.ts` | 1; bekçi yeşil; kanal kümesi 20 |
| P2-3 | Ana pencere kuralı (önce kırmızı: bugün ikinci pencere açık kalıyor) | `npm run derle && npx playwright test tests/e2e/panel.spec.ts -g "G15"` | ana pencere kapanınca 5 sn içinde süreç çıkar, kalan pencere 0, `arka-uc-durdu` olayı tam 1 |
| P2-4 | Komşu testler bozulmadı | `npx playwright test tests/e2e/panel.spec.ts tests/e2e/kopruler.spec.ts tests/e2e/kilit.spec.ts -g "pencere"` | yeşil (ana süreçte yaratılan gizli pencere kuralın dışında; L-10 aynı) |
| P2-5 | Tür, biçim, duman | `npm run typecheck`, `npm run lint`, `npm run duman` | hata 0; `DUMAN_OK` |

F11 ve etkinlik olayının gerçek Sahne penceresindeki ölçümü P4'tedir (KR-6, KR-8).

---

## P3 — Sahne sayfası, kura ekranları ve halka açık yüzeyin sökümü (Opus 5.5, efor `high`; Evre A; `frontend-design` becerisi devrede)

**İş:** A4 taşıması · sayfanın A2'ye göre uygulama içi rotaya bağlanması ve veri katmanının `supabase.rpc`'ye
çevrilmesi (G3) · A3'ün yollayan yanı · A5 metinleri · K-Y7-20 (kod ve adres gösterimleri) · G8 (yayın süresi alanı) ·
rota ve bekçi testleri.

**Dosyalar:**
- Taşı (`git mv`): A4 tablosundaki 17 çift. Taşımadan sonra `apps/web/src/features/kura-public/` ve
  `apps/web/tests/features/kura-public/` klasörleri KALMAZ.
- Değiştir: taşınan 17 dosya (ithal yolları; `api.ts` içinde `kuraBaglantisi`, `kuraFetch`, `KuraSuresiDolduError`
  ve süre dolma türleri silinir; `sahne.tsx` rotasında `?sahne=1`, aç / kapat düğmeleri ve `SuresiDolduBlock`
  silinir), `apps/web/src/routes/router.tsx`, `apps/web/src/routes/lottery/draw.tsx`,
  `apps/web/src/routes/lottery/results.tsx`, `apps/web/src/routes/lottery/applications.tsx`,
  `apps/web/src/features/lottery/api.ts`, `apps/web/src/features/lottery/messages.ts`,
  `apps/web/src/features/lottery/components/aday-karti.tsx`,
  `apps/web/src/features/lottery/components/lottery-meta-dialog.tsx`,
  `apps/web/src/routes/dev/showcase/toren-section.tsx`
- Değiştir (yalnız bayatlayan yorum satırı): `apps/web/src/routes/auth/login.tsx`,
  `apps/web/src/routes/hukuki/metin.tsx`, `packages/shared/src/lottery-ceremony.ts`
- Değiştir (test): `apps/web/tests/routes/lottery-draw.test.tsx`, `apps/web/tests/routes/lottery-results.test.tsx`,
  `apps/web/tests/routes/lottery-applications.test.tsx`, `apps/web/tests/features/lottery-api.test.ts`,
  `apps/web/tests/print-alanlari.test.tsx`,
  `apps/web/tests/appshell-lazy-guard.test.ts`, `apps/web/tests/routes/router-giris-sonrasi-kapi-guard.test.ts`,
  `apps/web/tests/h1-parite-guard.test.ts`, `apps/web/tests/design-guard.test.ts`, `apps/web/tests/tokens.test.ts`
  (yalnız `/kura` anan başlık)

**Arayüz:** Tüketir — A1 (işlev adları ve hata adları). Üretir — A2, A3.

**Yöntem notları:** Hukuki metnin KENDİSİ değişmez (K-YW-53); `hukuki/metin.tsx` içinde yalnız yorum. Sayfa
`kura_bulunamadi` yanıtında bugünkü "kura bulunamadı" bloğunu, `yetkisiz` ve öbür hatalarda bugünkü hata bloğunu
çizer; üç durum (yükleniyor / boş / hata) korunur. F11 ipucu yalnız masaüstü köprüsü varken görünür
(`masaustuKoprusu() !== null`). `npm run build` koşulmaz.

| # | Kabul ölçütü | Komut | Beklenen |
|---|---|---|---|
| P3-1 | Taşıma tam | `test ! -d apps/web/src/features/kura-public && test ! -d apps/web/tests/features/kura-public && test ! -f apps/web/src/routes/kura.tsx; echo $?` + `grep -rn "kura-public\|routes/kura'" apps/web/src apps/web/tests \| wc -l` | 0 ve 0 |
| P3-2 | Rota (önce kırmızı) | `npx vitest run tests/routes/lottery-sahne.test.tsx tests/appshell-lazy-guard.test.ts tests/routes/router-giris-sonrasi-kapi-guard.test.ts tests/h1-parite-guard.test.ts` | yeşil; `/kura/:kod` rotası yok; `/lottery/sahne/:lotteryId` korumaların içinde, kabuğun dışında |
| P3-3 | Veri katmanı (önce kırmızı) | `npx vitest run tests/features/lottery-sahne/api.test.ts tests/features/lottery-api.test.ts` | `supabase.rpc('lottery_sahne_durum' / 'lottery_sahne_yuk', { p_lottery_id })` çağrılır; `functions.invoke('lottery-verify')` ve `/functions/v1/lottery-verify` çağrısı 0; `kura_bulunamadi` → bulunamadı ekranı |
| P3-4 | Etkinlik olayı (önce kırmızı) | `lottery-sahne.test.tsx` ya da Sahne bileşen testi, sahte zamanlayıcıyla | oynatım sürerken 65 sn'de `ilkadim-etkinlik` en az 3 kez; duraklatılınca ve bitince sonraki 65 sn'de 0 |
| P3-5 | Kod ve adres gösterimi yok | `grep -rn "verifyCode\|verify_code\|/kura/" apps/web/src/routes apps/web/src/features/lottery/components apps/web/src/features/lottery/sahne \| wc -l` + `grep -c "dogrulamaKodu\|dogrulamaLinki\|dogrulaNotu\|kamuya açık sayfa" apps/web/src/features/lottery/messages.ts` | 0 ve 0 |
| P3-6 | A5 metinleri ve aday kartı (önce kırmızı) | `npx vitest run tests/print-alanlari.test.tsx tests/routes/lottery-applications.test.tsx tests/routes/lottery-draw.test.tsx tests/routes/lottery-results.test.tsx` | yeşil; kartta ve kopyalanan metinde adres yok, `torenNotu` var; kura ekranında tek Sahne bağlantısı `/lottery/sahne/<kimlik>` |
| P3-7 | Yayın süresi alanı yok (önce kırmızı: `lottery-results.test.tsx` içine "ayar penceresinde yayın süresi alanı yok" testi) | `npx vitest run tests/routes/lottery-results.test.tsx` + `grep -c "publicUntil" apps/web/src/features/lottery/components/lottery-meta-dialog.tsx` | yeşil; 0 |
| P3-8 | Tasarım ve tür | `npx vitest run tests/design-guard.test.ts tests/tokens.test.ts`, `npx tsc --noEmit`, `npm run lint` | yeşil; hata 0 |

---

## P4 — Uçtan uca pencere testleri (Opus 5.5, efor `high`; Evre B — P1, P2, P3 kabul edildikten sonra)

**İş:** Kura akışının gerçek pencerede, bir kez aktarıcı sahtesiyle, bir kez salon yoluyla ölçülmesi; Sahne penceresi
kuralları; iki ölçüm (görünürlük, `/lottery/results` taslak dalı).

**Dosyalar:**
- Yarat: `apps/desktop/tests/e2e/kura.spec.ts`, `apps/desktop/tests/e2e/yardimci/aktarici.ts`
- Değiştir: `apps/desktop/tests/e2e/pdf.spec.ts` (yalnız E-5 testi silinir — karşılığı KR-11)
- İzin: `apps/web` içinde `npm run build` (pencere testleri `apps/web/dist` okur); hedefli
  `npx playwright test tests/e2e/kura.spec.ts`. Tam `npm run e2e` koşulmaz (lider koşar).

**Arayüz:** Tüketir — A1, A2, A3, P2'nin kuralları.

**Yöntem notları:**
- Akış sırası için başvuru kaynağı `apps/web/e2e/kura-kabul.spec.ts`; orada hizmet anahtarıyla yapılan adımlar burada
  `sqlKos(uygulama, veriKoku, sql)` ile yapılır (tören saatini geçmişe çekme dahil). En az bir başvuru başvuru
  sihirbazından girilir; gerisi `sqlKos` ile eklenebilir. Tohumda kura yoktur.
- `aktarici.ts`: ana süreçte `globalThis.fetch` sarılır. Kipler: `tutarli` (iki aktarıcı aynı imza; `randomness` =
  imzanın SHA-256'sı; istenen tur numarası geri döner), `dusuk` (ikisi de ağ hatası), `tutarsiz` (iki farklı imza),
  `asili` (yanıt gelmez). Yardımcı, sahtelenen isteklerin ana bilgisayar adlarını sayar. İlk adım sahtenin
  çalıştığını kanıtlamaktır; çalışmıyorsa (program `fetch`'i yükleme anında yakalıyorsa) dur ve lidere sor.
- Test "yenileme" (`reload()`) kullanmaz; tören oynatımı klavyeyle "sonuca atla" (S) ile kısaltılabilir.

| # | Kabul ölçütü | Beklenen |
|---|---|---|
| KR-1 | Drand yolu uçtan uca (önce kırmızı: sahte kurulmadan çekim `beacon_erisilemedi`) | başvuru → kura → kilit → Töreni Başlat (`tutarli`) → çekim kipi `drand` → Sahne penceresi ikinci pencere olarak `/lottery/sahne/<kimlik>` adresinde açılır, oturum vardır → oynatım → sonuç listesi → ana pencerede sonuç → tutanak PDF. Sahtenin kaydında iki aktarıcı adı; iki pencerenin ağ isteklerinde aktarıcı adı 0 |
| KR-2 | Tutanak metni | PDF metninde `Yöntem: Drand`; `http`, `/kura/`, `Doğrulama kodu` 0; `Beacon imzası` var |
| KR-3 | Salon yolu uçtan uca (önce kırmızı) | `dusuk` → "Yeniden Dene" görünür, kura kilitli kalır → tören saati 11 dk geçmişe → salon paneli → 6 hane ve yöntem → çekim kipi `salon` → tutanakta `Yöntem: Salon` ve salon değeri satırı |
| KR-4 | Tutarsız yanıt | `tutarsiz` → tutarsızlık iletisi, çekim yapılmaz (durum kilitli) |
| KR-5 | Asılı aktarıcı | `asili` → 10 sn içinde hata iletisi; bu sırada ana pencerede başka bir düğme tıklanabilir |
| KR-6 | F11 | Sahne penceresinde F11 → `isFullScreen()` doğru; Esc → yanlış; ana pencerede F11 → yanlış kalır |
| KR-7 | Pencere kuralı | Sahne açıkken (a) kilitle → Sahne kapanır, ana pencere kilit ekranında; (b) ana pencere kapanır → Sahne kapanır, süreç çıkar |
| KR-8 | Tören sırasında etkinlik (önce kırmızı: P3 olayı olmadan 0) | ana süreçte `ilkadim:etkinlik` sayacı: girdisiz 40 sn oynatımda ≥ 1; oynatım yokken girdisiz 40 sn'de 0 |
| KR-9 | Görünürlük ölçümü (G12) | oynatım sırasında Sahne penceresi 3 sn `hide()` → `show()`; `GORUNURLUK_OLCUM` satırı (gizliyken ve sonra `document.visibilityState`, adım konumu); adres değişmez, sonuç listesine ulaşılır |
| KR-10 | `/lottery/results` taslak dalı | kilitlenmemiş kurada sonuç ekranı taslak boş durumunu çizer (hata ekranı değil) |
| KR-11 | Bilinmeyen kimlik | `/lottery/sahne/<uydurma kimlik>` → "kura bulunamadı" başlığı; genel hata metni 0 |
| KR-12 | Bütün | `npm run typecheck`, `npm run lint`, `npx playwright test tests/e2e/kura.spec.ts tests/e2e/pdf.spec.ts` → yeşil; `tasklist` temiz |

---

## Review Focus (bu koşunun en olası beş kırılma noktası; her birinin testi sahibi pakette)

1. **İnternet yok / yanıt gelmiyor → uygulama takılır.** Beklenen: 10 sn içinde anlaşılır ileti, pencere yanıt
   verir, salon yolu 10 dakika sonra açılır ve tören tamamlanır. Test: KR-3, KR-5.
2. **İki aktarıcı farklı yanıt verir → yanlış rastgelelikle çekim.** Beklenen: çekim yapılmaz. Test: KR-4.
3. **Tören ortasında boşta kilidi → Sahne penceresi kapanır.** Beklenen: oynatım sürerken kilitlenmez. Test: P3-4,
   KR-8.
4. **Yeni işlev yetki sormadan aday listesini verir** (eski işlev "kodu bilen okur" idi). Beklenen: üyeliksiz
   kullanıcı `yetkisiz`, oturumsuz çağrı 401, taslakta liste yok. Test: P1-3, P1-4, P1-9.
5. **Ana pencere kapanır, Sahne penceresi ve arka uç açık kalır** (ekranda kişisel veri, veritabanı açık). Beklenen:
   hepsi kapanır. Test: P2-3, KR-7.

---

## Lider adımları

1. Onay sonrası: `get_session` ile kimlik (Fable 5.2, `high`); Evre A — P1 ∥ P2 ∥ P3 üç ayrı oturum; her birinde
   model ve efor doğrulanır.
2. Evre A raporları: `git status` / `git diff --name-only` ile sahiplik paket listelerine karşı ölçülür; her kabul
   satırı lider tarafından yeniden koşulur. Aynı paket iki geri gönderimde kapanmazsa durulur, kullanıcıya taşınır.
3. Evre B — P4 tek oturum (web derlemesi ve hedefli pencere testleri yalnız onda).
4. Kapanış kapıları (işçiler boştayken, tek arka plan zinciri): `apps/desktop` `npm run typecheck`, `npm run lint`,
   `npx vitest run` (taban 73 dosya / 1 160), `npm run e2e` (taban 103; −1 E-5, + `kura.spec.ts`), `npm run duman`,
   `node arac/pgtap-kos.ts` (116 dosya / yeni toplam) · `apps/web` `npx tsc --noEmit`, `npm run lint`, tam
   `npx vitest run` (taban 413 / 7 445; −1 dosya), `npm run build`, `check:bundle`, `check:headers` · Docker yığını
   (kullanıcı Docker Desktop'ı Terminal panelinden açar): `npx -y supabase@2.122.0 db reset`, `test db`,
   `node arac/parite.ts` → `PARITE_OK kume=0 govde=0 bilinenDisi=0` · satır atıf aracı üç modda `"isaretsiz":0`.
5. Ekran turu: geçici bir pencere testiyle Sahne penceresinin dört durumu (duyuru, tören, sonuç, tam ekran) ve yeni
   aday kartı görüntülenir (`webContents.capturePage()`); geçici dosya silinir.
6. `graphify update .`; koşu kaydı; hafıza; Y7 aşama planında Y7-4 satırı; kullanıcıya 5 satırlık özet ve commit
   onayı sorusu. Onaysız commit ve push yok.

## Koşu sonunda bilinçli olarak açık kalanlar

- `apps/web/e2e/kura-kabul.spec.ts` kalkan sayfaya bağlı adımlar taşır → Y7-7 taşıma tablosu (G13).
- `teknik-mimari.md` kura bölümlerinin (halka açık yüzey, `lottery-verify`, işlev envanteri) yerel düzene göre
  yeniden yazımı → Y7 kapanış belgeleri (G14).
- `manage-lottery` programının `public_until` girdisi, `lotteries.public_until` ve `verify_code` sütunları ile yeni
  işlevlerdeki eski biçim (v1) uyum dalı durur → Y10 temizlik adayı (G2, G8, G9).
- Veri dışa aktarma paketindeki `verify_code` / `public_until` sütunları (ham tablo dökümü) değişmez.
- Yeni iki işlevde kampüs kapısı yok (P1 bulgusu): `lottery_lock` kuranın kampüsünü `current_location_ids` ile de
  soruyor, `lottery_sahne_durum` / `lottery_sahne_yuk` yalnız `lottery.manage` soruyor. Kart dört farka izin verdiği
  için eklenmedi. Bugün etkisi yok: okulda tek `owner` üyeliği yaşar ve o bütün kampüsleri görür (Y5); kampüse
  bağlı üyelik fikstürü yalnız duman dosyasında yazılabildiği için (K-Y5-11) kapının negatif testi de yazılamaz.
  Kampüse bağlı bir rol geri gelirse bu iki işleve kapı eklenir.
- Aynen kopyalanan iki işlev gövdesindeki yorumlar hâlâ `lottery-verify` ve "kamuya açık" diyor (G2: gövde katalogdan
  birebir). Y10 temizlik adayı.
- `supabase/functions/lottery-report/sozlesme.ts` `drandRoundUrl` kalır (lider kararı 2026-12-14, P1 sorusu üzerine):
  programın kendisi artık çağırmıyor, ama `apps/web/tests/shared/lottery-beacon.test.ts` üç yönlü parite için ithal
  ediyor ve o dosya paket listesinde yok. Silinmesi (test üç yönlüden iki yönlüye iner) → Y10 temizlik adayı ya da
  kullanıcı onayıyla ayrı küçük iş.
- Gerçek internetle ve gerçek salonda tören → Y7-10 sanal makine turu ve kullanıcının okul bilgisayarı.

## Koşu kaydı

- **2026-12-14 — Evre A dağıtımı.** Lider `get_session`: `claude-fable-5-2`, efor `high`. Üç oturum açıldı ve
  doğrulandı (`claude-opus-5-5`, efor `high`): P1 `y74-p1-veritabani`, P2 `y74-p2-pencere`, P3 `y74-p3-web`. HEAD
  `95f342a5`.
- **2026-12-14 — Evre A lider denetimi (P1, P2, P3; geri gönderim yok, dört ek kullanıcı ve lider kararıyla karta
  yazıldı).** Sahiplik: `git status --short` 64 girdi, hepsi paket listelerinde; taşıma 17 (A4), silme 3. Lider
  migration'ın tamamını, P2'nin farkını ve P3'ün rota, sayfa, veri katmanı ve Sahne bileşeni farklarını okudu. Lider
  ölçümleri (işçiler boştayken): masaüstü `npm run typecheck` 0, `npm run lint` 0, `npm run derle` 0
  (`EF_DERLE dosya=35 program=15`), `npx vitest run tests/kural-pencere.test.ts tests/ana-bekcisi.test.ts
  tests/arka-uc.test.ts tests/ef-kabuk.test.ts` → 4 dosya, 111 test geçti, `node arac/pgtap-kos.ts --beklenen-dosya 116
  --beklenen-iddia 4954` → `PGTAP dosya=116 kirilan=0 toplam=4954 gecen=4954 basarisiz=0 veriDegisti=0`; web
  `npx tsc --noEmit` 0, `npm run lint` 0, hedefli `npx vitest run` → 324 dosya, 6 148 test geçti, `npm run build` 0,
  `check:bundle` 248,03 KB (bütçe 296 KB), `check:headers` 0; pencere testleri `npx playwright test
  tests/e2e/panel.spec.ts -g "G15"` 1 / 1 ve `… panel.spec.ts kopruler.spec.ts kilit.spec.ts -g "pencere"` 8 / 8; koşu
  sonunda süreç yok.
  - **P1:** `99_g41_public.sql` 124 → 126 iddia (eski 124 = 96 taşındı + 13 birleşti + 15 kalktı; yeni 126 = 96 + 30).
    İki yeni işlev `lottery.manage` sorar, süre kapısı yoktur, taslakta (kilidi hiç açılmamış) `kura_bulunamadi` verir;
    üçlü revoke + `service_role` revoke + `authenticated` grant; eski iki işlev aynı migration'da düşer.
    `lottery-verify` silindi (program 16 → 15). **Kart taraması eksikleri (kullanıcı onayıyla eklendi):** sayım tabanı
    taşıyan dört bekçi testi ve `sablon.ts` `BEKLENEN_PROGRAM` ("P1 dosya listesi eki", "İkinci ek").
  - **P2:** kartın G6 öncülü yanlış çıktı ("P2 sapmaları"): ikinci pencere ana pencereyle zaten kapanıyordu; izleme
    kodu yazılmadı, davranış `outlivesOpener: false` ile sabitlendi. F11 yalnız Sahne adresinde, tuş yinelemesi
    (`isAutoRepeat`) sayılmaz. **Bulunan ürün kusuru:** kilit ile ana pencerenin kapanışı aynı ana denk gelince kilit
    yok edilmiş içerikte gezinti geçmişini temizlemeye çalışıp günlüğe hata yazıyordu; `kilitle` içerik nesnesini
    denetleyerek düzeltildi (kalıcı testi KR-7 (c)).
  - **P3:** Sahne rotası `RequireOrg` içinde, `AppShell` dışında; sayfa hep sahne kipinde. **Kart boşluğu:** çekilmiş
    kurada sonuç bölümleri hiç çizilmiyordu; lider kararı — tören sürerken gizli, bitince ya da oynatılamayınca görünür
    ("A5 eki ve G3 açıklaması"). Üç ek metin "A5 ikinci eki"nde; işçinin "yalnız bu ekranda görünür" önerisi yanlıştı
    (gerekçeler personel raporunda da var), metin düzeltilerek verildi.
  - **Kapsam dışı bulgular (P2):** ana pencere kapanınca ikinci penceredeki kaydedilmemiş değişiklik sorulmadan gider
    (Electron davranışı; Sahne'de form yok) · Sahne tam ekrandayken başka adrese gidilirse F11 / Esc işlemez (Sahne
    sayfasında uygulama içi başka adrese bağlantı yok, yalnız dış drand bağlantısı).
- **2026-12-14 — Evre B dağıtımı.** P4 `y74-p4-e2e` açıldı ve doğrulandı (`claude-opus-5-5`, efor `high`). İlk açma
  denemesi reddedildi: `start_session` yalnız kullanıcı mesajıyla başlayan turda çalışır.
- **2026-12-15 — Evre B lider denetimi (P4; geri gönderim yok).** Sahiplik: iki yeni dosya (`kura.spec.ts` 17 test,
  `yardimci/aktarici.ts`) ve `pdf.spec.ts` (yalnız E-5, iki metni ve yorum anmaları silindi); liste dışı dosya yok;
  ürün kodu değişmedi. Lider üç dosyayı okudu. Sahte yalnız iki aktarıcı adını sarar, ürün kodunda test yüzeyi yok.
  İşçinin dört "önce kırmızı" kanıtı (KR-1, KR-3, KR-7 (c), KR-8) geçici kopyada alındı. Kabul edilen sapmalar:
  - **KR-1 sırası:** Sahne çekimden ÖNCE açılır, çünkü "Sahne Modu" bağlantısı yalnız kilitli kuranın kartında
    çizilir; pencere törene kendi yoklamasıyla geçer (aşağıda "Kapsam dışı bulgu").
  - **KR-6 tuşları:** F11 ve Esc ana süreçten `sendInputEvent` ile basılır; Playwright'ın tuşu
    `before-input-event`e ulaşmıyor.
  - **KR-9:** Playwright sayfayı hep `visible` gösterdiği için odak taklidi Playwright'ın iç oturumundan kapatılır
    (`odakTaklidiniKapat`); Playwright yükseltmesinde bu yol değişirse KR-9 düşer → Y7-9 bağımlılık koşusunda bakılır.
    Ölçüm: görünürlük `visible` → `hidden` → `visible`, adım pencere gizliyken ilerledi, tören 125,2 – 125,4 sn sürdü
    (sabitlerden 125,0 sn). **G12 için düzeltme gerekmiyor.**
  - **KR-7 (c):** sabit süreli kapanış yarışı nadiren yakaladığı için iki gezinti olayı (`did-navigate`, `dom-ready`)
    eklendi; "geçiş yarıda kaldı" günlük satırı iddia edilmez (yalnız ölçüm satırında), iddia çıkış kodu 0,
    `arka-uc-durdu` 1, hata 0'dır.
  - **Tutanak:** "Tutanağı İndir" belgeyi açmaz, kayıt penceresi gösterir; test dosyayı seçilen yoldan okur ve metni
    yazı tipinin ToUnicode eşlemesiyle çözer.
  - **Kapsam dışı bulgu (lider; kullanıcıya soruldu):** çekilmiş ama Sahne penceresi kapalı bir kurada Sahne'yi
    yeniden açacak bağlantı yok — bağlantı yalnız kilitli kuranın kartında (`routes/lottery/draw.tsx`). Web döneminde
    adres elle açılabiliyordu; masaüstünde adres çubuğu yoktur. Pencere çekimden sonra kapanırsa (elle, ya da ana
    pencere kilitlenince — KR-7 (a)) tören yeniden gösterilemez.
- **2026-12-15 — Kapanış kapıları (lider; işçiler boştayken, Docker yığını açık).**
  - **Masaüstü (`apps/desktop`):** `npm run typecheck` 0 · `npm run lint` 0 · `npm run derle` 0
    (`EF_DERLE dosya=35 program=15`) · `npx playwright test tests/e2e/kura.spec.ts tests/e2e/pdf.spec.ts` → 21 / 21
    (6,2 dk) · `npm run e2e` → 119 / 119 (24,3 dk; taban 103, −1 E-5, +17 kura) · `npm run duman` →
    `DUMAN_OK electron=45.6.1 chrome=156.0.8078.129 node=24.23.0` · `node arac/pgtap-kos.ts --beklenen-dosya 116
    --beklenen-iddia 4954` → `PGTAP dosya=116 kirilan=0 toplam=4954 gecen=4954 basarisiz=0 veriDegisti=0` ·
    `node arac/parite.ts` → `PARITE_OK kume=0 govde=0 bilinenDisi=0`. Liderin iki koşusundaki ölçümler:
    `KR5_OLCUM` 5 154 ms ve 5 603 ms · `KR8_OLCUM` oynarken 1, oynamazken 0 (iki koşuda da) · `GORUNURLUK_OLCUM`
    `visible` → `hidden` → `visible`, adım gizliyken ilerledi, tören 125,6 sn · `KR7C_OLCUM` on ölçümün onunda çıkış 0,
    `arka-uc-durdu` 1, hata 0 (sekizinde geçiş yarıda yakalandı).
  - **Tam `npx vitest run` üç kez koşuldu:** üçüncüsü 73 dosya / 1 174 test yeşil. İlk iki koşuda birer test düştü,
    ikisi de bu koşunun dokunmadığı, süre ölçen testlerdir ve tek başına üçer kez geçti: `tests/surec-postgres.test.ts`
    "yetim sunucu" (eski postmaster'ın öldüğü denetlenirken hâlâ canlıydı) ve `tests/pdf-programlari.test.ts` P-6
    (en uzun tıkanma 427 ms, eşik 250 ms; Y7-2 ölçümü 40 ms). Koşular sırasında Docker yığını (9 kap) açıktı; önceki
    koşularda tam test Docker kapalıyken koşulmuştu. Yük kaynaklı oynama sayıldı; tekrarlarsa Y7-7'de ele alınır.
  - **Web (`apps/web`):** `npx tsc --noEmit` 0 · `npm run lint` 0 · `npx vitest run` → 412 dosya / 7 442 test (taban
    413 / 7 445; −1 dosya) · `npm run build` 0 · `check:bundle` 248,03 KB (bütçe 296 KB) · `check:headers` 0.
  - **Docker yığını:** `npx -y supabase@2.122.0 db reset` 0 · `test db` → `Files=116, Tests=4954`, `Result: PASS`.
  - **Depo kökü:** satır atıf aracı üç modda `"isaretsiz":0` · `graphify update .` (13 628 düğüm) · koşu sonunda
    `electron` / `postgres` / `postgrest` süreci yok.
  - **Ekran turu (geçici pencere testi, `webContents.capturePage()`; dosya silindi):** aday kartı (web adresi yok,
    tören notu var), kilitli kura kartı, Sahne penceresi duyuru / tören girişi / tören adımı / tam ekran (2560 × 1440)
    / tören tamamlandı ve sonuçlar. Bozuk yerleşim görülmedi. Not: Sahne'nin doğrulama şeridi "tarayıcınız" diyor
    (web döneminden kalan metin; A5'te yok) → Y7-5 metin taramasına aday.
- **2026-12-15 — Ek iş: çekilmiş kurada Sahne bağlantısı (kullanıcı onayı "Evet, ekle"; yukarıdaki kapsam dışı
  bulgunun karşılığı).** P3 oturumuna geri gönderildi (aynı oturum, efor `high`); dosya listesi P3'ün kendi listesinden
  iki dosya: `apps/web/src/routes/lottery/draw.tsx` ve `apps/web/tests/routes/lottery-draw.test.tsx`.
  - **İş:** `KontrolPaneli`nin çekilmiş kura dalında "Sonuçlara Git"in yanına, kilitli karttakiyle aynı bağlantı
    (`/lottery/sahne/<kura kimliği>`, ayrı pencere, metin `cekim.kilit.sahneModu` — yeni metin anahtarı yok).
    Onaylanmış kura Kontrol Paneli'nde çizilmediği için ona bağlantı eklenmedi (testte "0 bağlantı" iddiası var).
  - **Lider ölçümü öncesi:** Sahne sayfasının çekilmiş kurayı desteklediği okundu (`routes/lottery/sahne.tsx` töreni
    yeniden oynatır; `lottery_sahne_yuk` `drawn` / `approved` dalı; web testi "Faz B (drawn)").
  - **İşçi kanıtı:** yeni test ürün değişikliğinden önce düştü (`expected [] to have a length of 1`), sonra
    `lottery-draw.test.tsx` 34 / 34 (taban 33).
  - **Lider denetimi:** diff okundu (yalnız çekilmiş dal + dosya başı yorumu + bir yeni `it` ve onaylanmış kura testine
    bir iddia); `git status --short` yine 67 girdi, liste dışı dosya yok. `apps/web`: `npx tsc --noEmit` 0 ·
    `npm run lint` 0 · `npx vitest run` → 412 dosya / 7 443 test (+1) · `npm run build` 0 · `check:bundle` 248,04 KB ·
    `check:headers` 0. Satır atıf aracı üç modda `"isaretsiz":0`.
  - **Gerçek pencere (geçici pencere testi; dosya silindi):** Sahne hiç açılmadan çekim yapıldı; Kura ekranında
    çekilmiş kuranın kartında tek "Sahne Modu (projeksiyon)" bağlantısı görüldü; bağlantı ikinci pencereyi açtı
    (adres `/lottery/sahne/<kimlik>`, doğrulama şeridi çizildi, pencere sayısı 2); pencere kapatılıp bağlantıdan
    yeniden açıldı. 1 / 1 geçti; iki görüntü (kart ve çekimden sonra açılan Sahne) incelendi.
  - **Masaüstü, yeni `apps/web/dist` ile:** `npm run e2e` → 119 / 119 (24,5 dk; `KR5_OLCUM` 5 125 ms, `KR8_OLCUM`
    oynarken 1, oynamazken 0); koşu sonunda `electron` / `postgres` süreci yok. Masaüstü kodu, veritabanı ve sunucu
    programları bu ek işte değişmedi; tam masaüstü `vitest`, duman, pgTAP ve parite yeniden koşulmadı (yukarıdaki
    kapanış ölçümleri geçerli).
