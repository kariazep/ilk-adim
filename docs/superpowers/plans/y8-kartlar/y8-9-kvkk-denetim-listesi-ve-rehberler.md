# Y8-9 — KVKK denetim listesi ve rehberler

> **DURUM:** ONAYLANDI 2026-12-22 — kullanıcı kartı, üç kararda (a) seçenekleriyle ve iki dosyanın silinmesi dahil onayladı
> ("Onaylıyorum"). K-Y8-42 (a), K-Y8-43 (a), K-Y8-44 (dokuz madde kabul) bağlayıcıdır.

**Goal:** Okulun yöneticisi; verinin nasıl korunduğunu, bir ihlal şüphesinde ne yapacağını, yedekten nasıl döneceğini ve yılda
bir neyi denetleyeceğini depodaki rehberlerden okuyabilir. Bulut dönemini anlatan iki eski belge kalkar.

**Architecture:** Yalnız belge işidir; ürün kodu, veritabanı ve arayüz değişmez. Altı yeni rehber `docs/runbooks/` altına
yazılır, iki eski belge silinir, onlara işaret eden canlı belgeler ve bir bekçi iddiası güncellenir. Rehberlerin anlattığı her
davranış ürünün bugünkü hâlinden (kod, test, önceki kartların koşu kaydı) okunur; ölçülmemiş davranış yazılmaz.

**Tech Stack:** Markdown; denetim için `grep`, lider aracı `.claude/araclar/rehber-etiket-denetle.mjs` (lider yazar), `apps/web`
bekçi testleri.

**Spec:** `docs/superpowers/plans/2026-12-16-y8-dagitim-ve-veri-guvenligi-plani.md` (Y8-9 satırı, "Silme listesi", "🔒 Kullanıcı
adımları" 2); tasarım `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` ("Güvenlik ve KVKK" paragrafı, risk
kaydı K-YW-53, K-YW-48, K-YW-51, K-YW-54).

## Global Constraints

Aşama planının "Global Constraints" bölümü aynen geçerlidir. Bu karta özgü olanlar:

- **Depo herkese açıktır.** Rehberlere gerçek kişi adı, okul adı, telefon, e-posta adresi, gizli değer ve gerçek veri yazılmaz;
  doldurulacak yerler boş bırakılır (`……`). Zorlayıcı kapı `apps/web/tests/acik-depo-bekcisi.test.ts`.
- **Hukuki metin kullanıcı onayı ister (K-YW-53).** Olay planının metni bu kartın "Ek A" bölümüdür; işçi onu AYNEN yazar,
  yalnız Ek A'da işaretli doğrulamaları yapar. Rehberler hukuki tavsiye vermez; bunu açıkça söyler.
- **Bulut dönemi anlatılmaz.** Yeni rehberlerde Supabase, Netlify, Sentry, Firebase, `service_role`, "platform sahibi",
  "PORTAL", çok okullu anlatım ve e-posta gönderimi geçmez.
- **Dil:** sade Türkçe, okul yöneticisi için; her adımda nereye tıklanacağı yazılır. Programın düğme, sayfa ve menü adları
  düz çift tırnak içinde ve arayüzdeki yazımıyla AYNEN yazılır ("Şimdi yedekle"); Windows'un ve başka programların adları
  kalın yazılır (**Yine de çalıştır**). Bu ayrım denetim aracının girdisidir.
- **Tehlikeli komut yok:** rehberlerde disk şifrelemesi durumunu değiştiren komut (`manage-bde`, `Enable-BitLocker`,
  `Disable-BitLocker`) yazılmaz; BitLocker yalnız Windows'un kendi ekran adımlarıyla anlatılır.
- Yeni npm paketi, migration, arayüz değişikliği YOK. Yoruma ve canlı belgeye satır numarası yazılmaz; karar adları `L-3`
  biçiminde (tireli) yazılır.

## Kanıt (lider ölçümü, 2026-12-22, HEAD `10c56c16`, çalışma ağacı temiz)

| Olgu | Ölçüm |
|---|---|
| Eski belgeler | `legal/incident.md` (112 satır): Supabase paneli, `service_role`, destek oturumu, "platform sahibi", "İLK ADIM PORTAL" anlatır. `docs/runbooks/restore.md`: başlığı "Prod Geri Yükleme (Point-in-Time Recovery)", beş adımı bulut panelidir. |
| `docs/runbooks/` | Bugün iki dosya: `restore.md`, `yayimlama.md`. |
| Eski belgelere canlı atıf | `README.md` (iki yer), `README.en.md` (iki yer), `docs/README.md` (bir yer), `legal/README.md` (tablonun olay planı satırı), `apps/web/tests/satir-atif-bekcisi.test.ts` (`toContain('docs/runbooks/restore.md')`), `teknik-mimari.md` (yedekleme bölümünde "Runbook" maddesi; ihlal müdahale planı maddesi), `supabase/seed.sql` (bir yorum). |
| 2018/10 kararı | Kurumun sitesindeki resmî metin okundu (2026-12-22): 19 madde — 1; 2a, 2b, 2c, 2ç, 2d; 3a, 3b, 3c, 3ç, 3d, 3e; 4a, 4b; 5a, 5b, 5c, 5ç; 6. |
| 2019/10 kararı | Resmî duyuru okundu (2026-12-22): öğrenildiği andan itibaren en geç 72 saat içinde Kurula bildirim; etkilenen kişilere makul olan en kısa sürede; 72 saat aşılırsa gecikme nedeni açıklanır; bilgiler aşamalı verilebilir; ihlaller, etkileri ve önlemler kayıt altına alınır; müdahale planı hazırlanır ve belirli aralıklarla gözden geçirilir. Bildirim Kurumun "Veri İhlali Bildirim Formu" ile yapılır. |
| Yardım Merkezi | `apps/web/src/features/help/icerik/konular-yonetici.ts` 55 konu. Yedekleme (`yonetici-yedekleme`), geri yükleme (`yonetici-geri-yukleme`) ve güncelleme (`yonetici-guncelleme`) konuları Y8-3, Y8-4 ve Y8-5'te yazılmış. SmartScreen konusu yok. |
| Yardım konusu kuralı | `apps/web/tests/features/yardim-icerik.test.ts`: "her etiket kendi adımında AYNEN ve bir messages.ts kaynağında AYNEN geçer". Windows'un düğme adları (SmartScreen uyarısındakiler) hiçbir `messages.ts` dosyasında yoktur. |
| İşlem kaydının yeri | Ayarlar'da `/settings/kayit/kvkk` sayfasında "İşlem ve Erişim Kayıtları" bölümü (`apps/web/src/routes/settings/kayit/kvkk.tsx`). |
| Bilinen iki açık | 24 saati geçen kura başvuru taslağı yalnız aynı form yeniden açılınca silinir (Y7-7 kartı, "Devirler"). İmha edilen kayıt, saklama süresi dolana dek eski yedeklerde kalır (K-Y8-2: bilgisayarda son 7 günlük; yedek klasöründe son 3 günlük + 4 haftalık). |
| Bekleyen 🔒 | Okul ve ev bilgisayarında BitLocker henüz açılmadı (K-YW-48, K-YW-51). |

## Kullanıcı kararları (onayda bağlayıcı olur)

- **K-Y8-42 — SmartScreen anlatımı nerede dursun?** Windows, imzasız kurucuyu ilk çalıştırmada "bilinmeyen yayımcı" uyarısıyla
  durdurur (SmartScreen: Windows'un indirilen programları denetleyen koruması).
  (a) **Öneri:** yalnız kurulum rehberinde (`docs/runbooks/kurulum.md`). Yardım Merkezi'ne konu eklenmez: uyarı program
  kurulmadan ÖNCE çıkar, Yardım ise kurulduktan sonra okunur; testin etiket kuralı Windows'un düğme adlarını kabul etmez;
  aşama planının istediği öbür üç konu zaten yazılı. Böylece kart yalnız belge işi kalır.
  (b) Yardım Merkezi'ne de kısa bir konu: arayüz paketi, test kuralına istisna, web derlemesi ve pencere testleri eklenir.
- **K-Y8-43 — Olay planının metni.** Taslak bu kartın "Ek A" bölümüdür. (a) **Öneri:** olduğu gibi onayla. (b) Değişiklik
  iste (hangi cümle, nasıl). Belge yazıldıktan sonra son hâli commit öncesinde bir kez daha gösterilir.
- **K-Y8-44 — Programın karşılamadığı maddelerin kabulü.** 2018/10 listesinde aşağıdakiler "kullanıcı kabul etti" diye
  yazılır; kartı onaylamak bunları kabul etmektir (ilk dördü 2026-11-11'de K-YW-53 ve K-YW-54 ile kabul edilmişti, burada
  yalnız tabloya işlenir):
  1. BitLocker'ın "kriptografik yöntemlerle muhafaza" şartını karşıladığı varsayılır; alan şifrelemesi yapılmaz (3a).
  2. Şifreli yedek dosyası Google Drive klasöründe durabilir; anahtar dosyada değildir (3b, 5b, 5c).
  3. Rıza formu ıslak imzalı kâğıttır; kâğıt arşivin güvenliği okulundur (4a, 4b, 5ç).
  4. Tek Windows hesabı ve ortak uygulama parolası olduğu için işlem kaydı işi yapan kişiyi ayırt etmez (2c, 3c).
  5. **Yeni:** 24 saati geçen kura başvuru taslağı kendiliğinden silinmez; aynı form açılınca silinir. Düzeltmesi bu kartta
     yapılmaz, listeye açık madde olarak yazılır.
  6. **Yeni:** imha edilen bir kayıt, eski yedekler saklama süresini doldurana dek (en çok dört hafta) o yedeklerde kalır.
  7. **Yeni:** bağımsız sızma testi yaptırılmaz; "güvenlik testlerinin düzenli yapılması" şartının karşılığı otomatik
     testler (bekçiler, `ci`) ve yıllık kontrol listesidir (3ç, 3d).
  8. **Yeni:** politika, eğitim, gizlilik sözleşmesi, görev değişikliği ve fiziksel güvenlik (1, 2a, 2b, 2ç, 2d, 4a, 4b, 5a)
     okulun kendi idari işidir; program yalnız yıllık kontrol listesinde hatırlatır.
  9. **Yeni:** BitLocker açılana dek 3a "eksik" durumundadır; gerçek veri girilmeden önce açılması kullanıcı adımıdır (🔒).

  > **REVİZYON 2026-12-22 (koşu içinde, kullanıcı onaylı — "Onaylıyorum"):** işçi ölçümü ve lider doğrulamasıyla üç değişiklik.
  > Madde 2'nin doğrusu: yedek anahtarının şifrelenmiş kopyası yedek dosyasının içindedir; açık hâlde yazılmaz ve parola ya da
  > kurtarma anahtarı olmadan açılamaz. Madde 6'nın doğrusu: 35 günden eski yedek silinir, en yeni yedek hiç silinmez; imha
  > edilen kayıt eski yedeklerde 35 güne dek kalabilir. Yeni madde 10: işlem kaydı her işlemi kapsamaz (yoklama girişi, günlük
  > rapor, duyuru, takvim, sınıf ve kampüs değişiklikleri, liste çıktılarının çoğu); eksiklerin kayda bağlanması ayrı kod işidir.
  > A3'teki "dokuz madde" bu yüzden "on madde" okunur. Aynı onayla Ek A'da dört cümle düzeltildi (işlem kaydı; eski kâğıdın
  > imha sırası; bilgisayardaki eski yedekler; yeni yedeğin "Son yedek" kartında görülmesi).

## Lider kararları (itiraz yoksa bağlayıcı)

- **L-1 — Altı rehber, sabit adlarla** (`docs/runbooks/`): `kvkk-2018-10-karsilik.md` · `ihlal-olay-plani.md` ·
  `yillik-guvenlik-kontrolu.md` · `yedek-ve-geri-yukleme.md` · `acil-durum-provasi.md` · `kurulum.md`. Rehberler birbirine yalnız
  bu adlarla bağlanır.
- **L-2 — Güncelleme takvimi ayrı belge olmaz;** `yillik-guvenlik-kontrolu.md` içinde "Güncelleme takvimi" bölümüdür
  (Electron, PostgreSQL, Visual C++; yılda bir bakılacak tek liste olsun diye).
- **L-3 — Karşılık tablosunun durum sözlüğü sabittir:** `Karşılanıyor` · `Kısmen` · `Eksik` · `Okulun işi` · `Uygulanmaz` ·
  `Kullanıcı kabul etti`. Her satır tam bir durum taşır; `Karşılanıyor` ve `Kısmen` satırı depoda VAR olan en az bir kanıt yolu
  (kod, test ya da rehber) gösterir.
- **L-4 — Eski iki belge silinir, yerine yönlendirme dosyası bırakılmaz.** Tarihli belgelerdeki (plan, kart, denetim raporu,
  §19) ve migration yorumlarındaki eski atıflara dokunulmaz; onlar o günün kaydıdır.
- **L-5 — `teknik-mimari.md` yeniden yazılmaz** (tam yeniden yazım Y10, K-YW-49): yalnız iki yere tarihli REVİZYON notu
  düşülür (yedekleme bölümündeki "Runbook" maddesi ve ihlal müdahale planı maddesi), ikisi de yeni rehbere işaret eder.
- **L-6 — Program etiketi denetimi araçladır.** Lider `.claude/araclar/rehber-etiket-denetle.mjs` aracını yazar: altı rehberdeki
  düz çift tırnaklı her ifadeyi `apps/web/src`, `apps/desktop/src` ve `apps/desktop/kurucu` altındaki metin dosyalarında AYNEN
  arar; bulunmayanları listeler; son satırı `ETIKET_DENETIM bulunmayan=<n>`dir. Etiket olmayan alıntı (bir cümle, bir belge
  adı) düz çift tırnakla yazılmaz. Kod blokları ve ters tırnaklı kod aralıkları taranmaz. Kurucunun, depoda metni
  bulunmayan standart düğmeleri (kurucu çatısının kendi metinleri) başka programın etiketi sayılır ve kalın yazılır.
- **L-8 — Yıllık kontrolde geri yükleme sorusu kayıtlara dokunmaz (koşu içinde, 2026-12-22).** Tam prova
  (`acil-durum-provasi.md`) bir kez, uydurma kayıtlarla ve gerçek kayıtlar girilmeden önce yapılır (K-Y8-4, K-YW-51); son
  adımı okul bilgisayarında geri yüklemedir. Yıllık kontrol bunun yerine "son yedek açılıyor mu" diye sorar: geri yükleme
  penceresinde özet ekranına dek gidilir ve vazgeçilir.
- **L-7 — Sanal makine adımı yok.** Bu kart hiçbir programı çalıştırmaz; rehberlerin gerçek kurulumla sınanması Y8-10'un
  işidir (kabul turu rehberler elde koşulur).

## Sapmalar (aşama planına göre; onayda geçerli olur)

1. Aşama planı "P2 Yardım konuları" diyordu; üç konu önceki koşularda yazıldığı ve K-Y8-42 (a) ile dördüncüsü rehbere
   gittiği için arayüz paketi yoktur. K-Y8-42 (b) seçilirse kart yeniden yazılır.
2. Güncelleme takvimi ayrı belge değil, yıllık kontrolün bölümüdür (L-2). Kurulum rehberi aşama planında adıyla geçmiyordu;
   "SmartScreen rehberi yazılır" kısıtının yeridir.
3. Silme listesine ek yoktur (`legal/incident.md`, `docs/runbooks/restore.md`); ama silmenin gerektirdiği bir test iddiası
   değişir (`satir-atif-bekcisi.test.ts`, tek satır).

## Arayüzler (paketler arası)

**A1 — Dosya adları** L-1'deki altı addır. P1 üçünü, P2 üçünü yazar; her paket öbür paketin rehberine adıyla bağ verebilir
(dosya henüz yoksa da bağ yazılır; lider birleştirmede ölçer).

**A2 — Rehber iskeleti (altısında da aynı):** `# <başlık>` · hemen altında tek paragraf: belgenin kimin için olduğu ve
"Bu belge hukuki tavsiye değildir." cümlesi (yalnız `kvkk-2018-10-karsilik.md`, `ihlal-olay-plani.md` ve
`yillik-guvenlik-kontrolu.md` için zorunlu) · `## ` başlıklı bölümler · en sonda `## İlgili rehberler` (öbür rehberlere bağ).

**A3 — Karşılık tablosu** (`kvkk-2018-10-karsilik.md`, tek tablo, 19 satır, bu sırayla): sütunlar `Madde` · `Ne istiyor`
(kendi sözümüzle, en çok bir cümle; kararın metni kopyalanmaz) · `Karşılık` · `Kanıt` · `Durum`. `Madde` hücresi tam şu
değerlerden biridir: `1`, `2a`, `2b`, `2c`, `2ç`, `2d`, `3a`, `3b`, `3c`, `3ç`, `3d`, `3e`, `4a`, `4b`, `5a`, `5b`, `5c`,
`5ç`, `6`. Tablonun altında `## Açık maddeler` bölümü K-Y8-44'ün dokuz maddesini numarasıyla sayar.

## Ortak kurallar (her brief'e girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; belgeyi sen yazarsın. Yalnız paketinin dosyalarına dokunursun; başka
  dosya gerekiyorsa ya da bir şey belirsizse durur, lidere sorarsın.
- Depo dosyaları yalnız Edit aracıyla değişir (yeni dosya Write ile). Dosya silme yalnız kartta adı yazan dosya için ve
  `git rm` ile yapılır. Commit, dal değişikliği, etiket, push, `npm install`, `npm run build`, `npm run e2e` ve tam `vitest`
  yok. Alt ajan, iş akışı, yeni oturum yok. `.claude` altına yazılmaz.
- Electron açılmaz; kurucu ve paketli program çalıştırılmaz; sistem ayarı değiştirilmez; Docker ve Supabase komut satırı aracı
  kullanılmaz.
- **Uydurma yok:** rehbere yazılan her program davranışı koddan, testten ya da önceki bir kartın koşu kaydından okunur. Emin
  olunamayan cümle yazılmaz; "Kapsam dışı bulgular"da sorulur. Okunacak yerler: `apps/web/src/features/masaustu/messages.ts`,
  `apps/web/src/features/help/icerik/konular-yonetici.ts`, `apps/desktop/README.md`, `docs/runbooks/yayimlama.md`, aşama planı
  ve `y8-kartlar/` altındaki Y8-1 … Y8-8 kartlarının "Koşu kaydı" bölümleri.
- Depo herkese açıktır: gerçek kişi, okul, telefon, e-posta, gizli değer yazılmaz. Yoruma ve canlı belgeye satır numarası
  yazılmaz.
- Graphify: `graphify-out/graph.json` varsa ilk aramadan önce `graphify query "<soru>"` koşulur; işçi `graphify update` koşmaz.
- Rapor: değişen dosyaların tam listesi + her kabul satırı için komut ve çıktı özeti + her rehber cümlesinin dayandığı kaynak
  (bölüm başına bir satır) + "Kapsam dışı bulgular".

## Paketler (dosyalar çakışmaz; ikisi birlikte koşar)

### P1 — KVKK belgeleri (efor `high`)

**Dosyalar:** `docs/runbooks/kvkk-2018-10-karsilik.md` (YENİ) · `docs/runbooks/ihlal-olay-plani.md` (YENİ) ·
`docs/runbooks/yillik-guvenlik-kontrolu.md` (YENİ) · `legal/incident.md` (SİLİNİR) · `legal/README.md` (yalnız tablonun olay
planı satırı: yeni dosyaya işaret eder).

**İş:**

- `kvkk-2018-10-karsilik.md`: A3 tablosu. Karşılıklar için başlangıç eşlemesi (işçi her kanıt yolunu açıp doğrular, yanlışsa
  düzeltir ve raporda söyler): 3a → disk şifrelemesi denetimi ve sağlık kilidi (`apps/desktop/src/cekirdek/disk-sifreleme`,
  `apps/desktop/src/cekirdek/gecit/saglik-kapisi.ts`, `apps/desktop/tests/saglik-katalog-bekcisi.test.ts`), şifreli yedek
  (`apps/desktop/src/cekirdek/yedek/kapsayici.ts`, `apps/desktop/tests/yedek-kapsayici.test.ts`) — durum `Eksik` (K-Y8-44
  madde 9) · 3b → yedek anahtarı dosyada değil, kurtarma anahtarı kâğıtta, BitLocker kurtarma anahtarı Microsoft hesabında ve
  kâğıtta · 3c → işlem kaydı (`audit_log`; arayüzde "İşlem ve Erişim Kayıtları") — `Kısmen` · 3ç → güncelleme (`apps/desktop/src/cekirdek/guncelleme`),
  "Güncelleme takvimi" bölümü, yıllık kontrol · 3d → uygulama kilidi (`apps/desktop/src/cekirdek/kilit`), tek yönetici,
  otomatik testler · 3e → uzaktan erişim yok: `Uygulanmaz` (kurulursa iki adımlı doğrulama kuralı yazılır) · 5a → program
  e-posta göndermez: `Okulun işi` · 5b → yedek dosyası şifreli, anahtar ayrı · 5c → sunucular arası aktarım yok; internete
  yalnız kura rastgeleliği ve güncelleme için çıkılır (`apps/web/tests/bulut-bekcisi.test.ts`,
  `apps/desktop/src/ana/kurallar/erisim.ts`) · 6 → bu rehber seti. Öbür satırlar K-Y8-44'e göre.
- `ihlal-olay-plani.md`: Ek A AYNEN (başlıklar, sıra, cümleler). İşçi yalnız Ek A'da `[DOĞRULA]` ile işaretli dört cümleyi
  kaynağına karşı ölçer; doğruysa işareti kaldırıp cümleyi bırakır, yanlışsa cümleyi YAZMAZ, durur ve lidere sorar.
- `yillik-guvenlik-kontrolu.md`: bölümler bu sırayla — "Ne zaman yapılır" · "Bilgisayar ve Windows" (BitLocker açık mı,
  Windows güncel mi, Windows hesabının parolası var mı, uzaktan erişim programı kurulu mu) · "Program" (sürüm güncel mi, son
  yedek tarihi, yedek klasörü, deneme geri yüklemesi, bekleyen imha, kurtarma anahtarının yeri) · "Okulun kendi işleri"
  (K-Y8-44 madde 8'in sekiz başlığı, her biri tek soru) · "Güncelleme takvimi" (L-2: hangi bileşen, kim günceller, ne sıklıkla
  bakılır, desteğin bittiği tarih yalnız kaynağı gösterilebiliyorsa yazılır) · "Kontrol kaydı" (boş tablo: tarih, kim baktı,
  bulgu, yapılan iş) · "İlgili rehberler". Her kontrol maddesi evet / hayır sorusudur ve "hayır"da ne yapılacağını söyler.

| Kabul | Komut (kök) | Beklenen |
|---|---|---|
| K1-1 | aşağıdaki K1-1 komutu | 19 |
| K1-2 | karşılık tablosunun her satırının son hücresi | L-3 sözlüğünden tam bir değer (lider satır satır okur) |
| K1-3 | aşağıdaki K1-3 komutu | çıktı boş (gösterilen her yol depoda var) |
| K1-4 | `grep -c "^## " docs/runbooks/ihlal-olay-plani.md docs/runbooks/yillik-guvenlik-kontrolu.md` ve olay planı başlıklarının Ek A ile karşılaştırması | 12 · 7; olay planında adlar ve sıra Ek A ile aynı; `[DOĞRULA]` 0 kez geçer |
| K1-5 | aşağıdaki K1-5 komutu | 0 satır |
| K1-6 | `test ! -e legal/incident.md; echo $?` · `git grep -n "incident.md" -- legal README.md docs/README.md docs/runbooks` | 0 · 0 satır (P2 `restore.md`yi sildikten sonra ölçülür) |
| K1-7 | aşağıdaki K1-7 komutu | 0 satır |
| K1-8 | `node .claude/araclar/rehber-etiket-denetle.mjs` | P1'in üç dosyası için bulunmayan 0 |
| K1-9 | satır atıf üç kip · `apps/web`: `npx vitest run tests/acik-depo-bekcisi.test.ts` | `"isaretsiz":0`; tümü geçer |

P1 komutları (kökten; tabloda dikey çizgi kaçışı gerektiği için burada yazılıdır):

```bash
# K1-1
grep -c -E '^\| (1|2a|2b|2c|2ç|2d|3a|3b|3c|3ç|3d|3e|4a|4b|5a|5b|5c|5ç|6) \|' docs/runbooks/kvkk-2018-10-karsilik.md
# K1-3
grep -o '`[^`]*`' docs/runbooks/kvkk-2018-10-karsilik.md | tr -d '`' | grep -E '^(apps|supabase|docs|packages|legal)/' | sort -u | while read -r yol; do [ -e "$yol" ] || echo "YOK $yol"; done
# K1-5
git grep -n -i -E 'supabase|netlify|sentry|firebase|service_role|platform sahibi|PORTAL' -- docs/runbooks/kvkk-2018-10-karsilik.md docs/runbooks/ihlal-olay-plani.md docs/runbooks/yillik-guvenlik-kontrolu.md
# K1-7 (K2-4 ile aynı)
git grep -n -i -E 'manage-bde|Enable-BitLocker|Disable-BitLocker' -- docs/runbooks
```

### P2 — kullanım rehberleri ve eski atıflar (efor `medium`)

**Dosyalar:** `docs/runbooks/yedek-ve-geri-yukleme.md` (YENİ) · `docs/runbooks/acil-durum-provasi.md` (YENİ) ·
`docs/runbooks/kurulum.md` (YENİ) · `docs/runbooks/restore.md` (SİLİNİR) · `README.md` ve `README.en.md` (yalnız `restore.md`
geçen ikişer satır) · `docs/README.md` (yalnız `runbooks/` satırı) · `teknik-mimari.md` (yalnız L-5'in iki notu) ·
`apps/web/tests/satir-atif-bekcisi.test.ts` (yalnız `toContain('docs/runbooks/restore.md')` iddiası →
`docs/runbooks/yedek-ve-geri-yukleme.md`; test başlığındaki "restore runbook" sözü de buna göre).

**İş:**

- `yedek-ve-geri-yukleme.md`: bölümler — "Yedek ne zaman alınır" (K-Y8-9) · "Yedekler nerede durur ve kaç tane saklanır"
  (K-Y8-2) · "Yedek klasörünü seçme" · "Elle yedek alma" · "Yedekten geri yükleme" (üç yol: Ayarlar'dan, açılış hata
  ekranından, yeni bilgisayarda ilk açılışta) · "Parola ve kurtarma anahtarı" (K-Y8-1; ikisi de yoksa yedek açılmaz) ·
  "Kurtarma anahtarını yenileme" · "Bozuk güncellemeden dönüş" (K-Y8-12) · "Sık sorulanlar" · "İlgili rehberler".
- `acil-durum-provasi.md`: bölümler — "Acil durum nedir" (okul bilgisayarı arızalı ya da erişilemez; ev bilgisayarı yalnız
  o zaman, geçici olarak kullanılır — K-YW-51) · "Provadan önce" (ev bilgisayarında BitLocker; yedek dosyasının elde olması;
  yapay zekâ yardımcısının oturumu kapalı) · "Prova adımları" (kur → "Elimde yedek var" → aç → bir kayıt değiştir → "Yedek al
  ve bu kopyayı kapat" → okul bilgisayarında geri yükle) · "Prova bitince" (ev bilgisayarındaki kopya kapalı kalır) ·
  "Prova kaydı" (boş tablo) · "İlgili rehberler". Adımlar Y8-4 kartının koşu kaydındaki zincirle aynı sırada yazılır.
- `kurulum.md`: bölümler — "Kurulumdan önce" (Windows 11; BitLocker'ın Windows ekranından açılması ve kurtarma anahtarının
  saklanması; yönetici izni gerekmez) · "Kurucuyu indirme" (dağıtım deposunun sürümler sayfası; depo adı
  `apps/desktop/src/cekirdek/guncelleme/depo.ts` dosyasından) · "Windows uyarısı (SmartScreen)" (uyarı neden çıkar: kurucu
  imzasızdır; nasıl geçilir; indirilen dosyanın doğru dosya olduğu nasıl anlaşılır: sürümler sayfasındaki ad ve boyut) ·
  "Kurulum adımları" (lisans ekranı dahil) · "İlk açılış" (parola, kurtarma anahtarı, yedek klasörü) · "Güncelleme" (program
  kendisi bulur; güncellemede aynı uyarının çıkıp çıkmadığı YALNIZ ölçülmüş değerle yazılır: kaynak `spike/yerel-windows`
  sonuç kayıtlarındaki `guncelleme.motwVar`; ölçüm bulunamazsa cümle yazılmaz, raporda sorulur) · "Kaldırma" (K-Y8-14: iki
  tür) · "İlgili rehberler".
- Eski atıflar: `README.md` ve `README.en.md`'de "geri yükleme adımları `restore.md`'dedir" cümlesi yeni rehbere işaret eder
  ("sunucu gizli anahtarları" sözü kalkar); dizin tablolarındaki örnek ad yeni rehber olur. `teknik-mimari.md` L-5 notları:
  `> **REVİZYON 2026-12-22 (Y8-9):** …` biçiminde, eski maddenin hemen altına.

| Kabul | Komut (kök) | Beklenen |
|---|---|---|
| K2-1 | `grep -c "^## " docs/runbooks/yedek-ve-geri-yukleme.md docs/runbooks/acil-durum-provasi.md docs/runbooks/kurulum.md` | 10 · 6 · 8 (yukarıdaki başlıklar, bu sırayla) |
| K2-2 | `test ! -e docs/runbooks/restore.md; echo $?` · `git grep -n "restore.md" -- README.md README.en.md docs/README.md docs/runbooks legal apps` | 0 · 0 satır |
| K2-3 | aşağıdaki K2-3 komutu | 0 satır |
| K2-4 | P1 komutlarındaki K1-7 komutu | 0 satır |
| K2-5 | `node .claude/araclar/rehber-etiket-denetle.mjs` | P2'nin üç dosyası için bulunmayan 0 |
| K2-6 | `git diff --stat -- teknik-mimari.md README.md README.en.md docs/README.md` | `teknik-mimari.md` yalnız ekleme (iki not); öbür üçünde toplam 5 satır değişir |
| K2-7 | `apps/web`: `npx vitest run tests/satir-atif-bekcisi.test.ts tests/acik-depo-bekcisi.test.ts` · satır atıf üç kip | tümü geçer; `"isaretsiz":0` |

P2 komutu (kökten):

```bash
# K2-3
git grep -n -i -E 'supabase|netlify|sentry|firebase|service_role|PITR|platform sahibi' -- docs/runbooks/yedek-ve-geri-yukleme.md docs/runbooks/acil-durum-provasi.md docs/runbooks/kurulum.md
```

## Review Focus (lider denetimi)

1. **Rehber, programda olmayan bir düğmeyi ya da davranışı anlatır.** Yönetici ekranda bulamaz. Kapı: K1-8 / K2-5 (etiket
   aracı) ve raporun "her bölümün kaynağı" listesi; lider her rehberden üç cümleyi kaynağına karşı kendisi ölçer.
2. **Olay planı bulut dönemini ya da olmayan bir kişiyi ("platform sahibi") anar.** Kapı: K1-5.
3. **Rehber gerçek kişi, okul ya da gizli değer taşır** (depo herkese açık). Kapı: açık depo bekçisi; lider altı dosyayı okur.
4. **Karşılık tablosu olmayan bir dosyayı kanıt gösterir ya da "Karşılanıyor" der ama karşılık yoktur.** Kapı: K1-3; lider
   `Karşılanıyor` satırlarının her birini kanıtına karşı okur.
5. **Rehber, yöneticiyi geri alınamaz bir işe uyarısız yönlendirir** (geri yükleme eski kayıtları siler; "Verileri de sil";
   kopyayı kapatma; eski yedekleri silme). Beklenen: bu dört adımın her birinde ne kaybedileceği aynı paragrafta yazılıdır.
   Kapı: lider okur.

## Lider adımları

1. Onaydan sonra `.claude/araclar/rehber-etiket-denetle.mjs` aracını yaz (L-6) ve boş girdide `ETIKET_DENETIM bulunmayan=0`
   verdiğini ölç.
2. İki oturumu aç (Opus 5.6; P1 `high`, P2 `medium`); `get_session` ile doğrula.
3. Raporları oku; `git status --porcelain` ile sahipliği ölç; K1-1 … K1-9 ve K2-1 … K2-7'yi kendin koş; Review Focus'u oku.
4. Kapılar (işçiler boşta): `apps/web` `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, `npm run build` · `apps/desktop`
   `npm run typecheck`, `npm run lint`, `npx vitest run` · satır atıf üç kip. Ürün kodu değişmediği için gömülü pgTAP, pencere
   testleri, duman ve `graphify update` KOŞULMAZ (bir işçi ürün kodu değiştirdiyse paket reddedilir).
5. Olay planının son hâlini kullanıcıya göster (K-Y8-43); koşu kaydı, aşama planı, hafıza → 5 satırlık özet → commit onayı.
6. Kapanış belgeleri (CLAUDE.md'de rehberlerin yeri gerekiyorsa tek cümle; teknik-mimari §19 satırı) — aynı commit ya da ayrı,
   onayda sorulur. Gönderim ayrı onayla.

## Kapsam dışı (devir)

- `legal/README.md`nin geri kalanı ve `legal/kvkk-basvuru.md` web dönemini anlatır; hukuki metinlerin yeniden yazımı Y10'dadır.
- `README.en.md`deki Supabase komut satırı aracı uyarısı bayattır (Y8-7'de araç bırakıldı); İngilizce README'nin güncellenmesi
  ayrı iştir.
- `supabase/seed.sql`deki bir yorum `legal/` klasörünün içeriğini eski hâliyle sayar; veritabanı dosyasına bu kartta dokunulmaz.
- 24 saati geçen kura taslağının kendiliğinden silinmesi (K-Y8-44 madde 5) kod işidir; ayrı kart.
- Dağıtım deposunun (`kariazep/ilk-adim-kurulum`) kendi README'sine kurulum rehberinin konması: o depo bu kartın dışındadır;
  Y8-10'da kullanıcı adımı olarak sorulur.
- Rehberlerin gerçek kurulumla ve gerçek donanımla sınanması: Y8-10 ve Y10.

## Ek A — Olay planının metni (K-Y8-43; `docs/runbooks/ihlal-olay-plani.md` AYNEN bu metindir)

`[DOĞRULA]` ile başlayan cümleler işçinin kaynağına karşı ölçeceği cümlelerdir; işaret belgeye yazılmaz.

```markdown
# Kişisel veri ihlali olay planı

Bu belge okulun yöneticisi içindir: İLK ADIM programında tutulan kişisel verilere yetkisiz birinin ulaştığından
şüphelenildiğinde yapılacakları sırasıyla anlatır. Bu belge hukuki tavsiye değildir; emin olunmayan durumda Kişisel Verileri
Koruma Kurumuna ya da bir hukukçuya danışılır.

## Bu plan ne zaman kullanılır

Kesin olması gerekmez; şüphe yeter. Aşağıdakilerden biri olduysa plan başlar:

- Programın kurulu olduğu bilgisayar çalındı, kayboldu ya da yetkisiz biri tarafından kullanıldı.
- Uygulama parolası ya da kurtarma anahtarı başkasının eline geçti (kâğıt kayboldu, parola birine söylendi).
- Yedek dosyalarının durduğu klasöre, taşınabilir belleğe ya da Google hesabına yetkisiz biri ulaştı.
- Programdan alınan bir çıktı (liste, Excel dosyası, PDF, yazdırılmış belge) yanlış kişiye gitti ya da kayboldu.
- Bilgisayarda zararlı yazılım bulundu.

## Kim sorumlu

Verinin sorumlusu okuldur. Bu planı okulun yöneticisi yürütür: ……………… (görev adı yazılır; ad yazılmaz). Yönetici yoksa
yerine bakacak kişi: ……………… Bu iki satır kâğıt kopyada doldurulur.

Programı geliştiren kişi okulun verisini görmez ve bilgisayara uzaktan bağlanamaz; bildirimi o yapmaz. Teknik soru için
kendisine danışılabilir.

## 1. Zamanı not edin

Şüphenin öğrenildiği günü ve saati hemen yazın. Kuruma bildirim süresi (72 saat) bu andan başlar.

## 2. Erişimi kesin

Duruma uyanları, bu sırayla yapın:

- Bilgisayar eldeyse programda "Şimdi kilitle" düğmesine basın.
- Ayarlar'da "Profilim" sayfasındaki "Uygulama kilidi" kartından "Parolayı değiştir" ile yeni bir uygulama parolası
  belirleyin.
- "Kurtarma anahtarını yenile" ile yeni bir kurtarma anahtarı alın; yenisini kâğıda yazın. Eski kâğıdı, aşağıdaki adımda
  eski yedekleri sildikten sonra imha edin.
- [DOĞRULA] Parola ya da kurtarma anahtarı başkasının eline geçtiyse, eski yedek dosyaları o eski parola ya da anahtarla
  hâlâ açılabilir. Bu yüzden parolayı ve anahtarı yeniledikten sonra "Şimdi yedekle" ile yeni bir yedek alın; ardından eski
  yedek dosyalarını yedek klasöründen ve varsa Google Drive'ın çöp kutusundan silin. Silinen yedeğe geri dönülemez; önce
  yeni yedeğin alındığını "Yedekleme" sayfasındaki "Son yedek" kartında görün. Bu bilgisayardaki
  `C:\ProgramData\IlkAdim\yedekler` klasöründe duran eski yedekler de eski parola ya da anahtarla açılır; program,
  kullanıldığı sürece, 35 günü dolduran yedekleri kendiliğinden siler. Beklemek istemiyorsanız onları da elle silin.
- Yedekler Google Drive'daysa Google hesabının parolasını değiştirin ve hesaba bağlı cihazları gözden geçirin.
- Bilgisayar çalındıysa ya da kayıpsa: Windows'a girilen Microsoft hesabının parolasını başka bir cihazdan değiştirin ve
  durumu kolluğa bildirin.
- Zararlı yazılım şüphesi varsa bilgisayarı internetten ayırın ve temizlenene dek programı kullanmayın.

## 3. Neyin etkilendiğini belirleyin

Şu soruları yanıtlayın ve yazın:

- Hangi veriler etkilenmiş olabilir: çocuk kimlik bilgileri, veli iletişim bilgileri, sağlık bilgileri, fotoğraflar, ödeme
  kayıtları, personel bilgileri?
- Yaklaşık kaç çocuk, kaç veli, kaç personel?
- Bilgisayarda disk şifrelemesi (BitLocker) açık mıydı? Olay sırasında bilgisayar kapalı ya da Windows oturumu kilitli miydi?
  İkisinin de yanıtı evetse diskteki veriler Windows hesabının parolası bilinmeden okunamaz.
- Program o sırada kilitli miydi?
- [DOĞRULA] Etkilenen şey yalnız yedek dosyasıysa: yedek dosyası şifrelidir; uygulama parolası ya da kurtarma anahtarı
  olmadan açılamaz. Parola ve anahtar güvendeyse dosyanın içeriği okunamaz.
- Programda yapılan işlemlerin bir bölümü Ayarlar'da KVKK sayfasındaki "İşlem ve Erişim Kayıtları" bölümünde görünür; her
  işlem bu kayda düşmez (örneğin günlük yoklama girişi ve günlük rapor). Bir işin kayıtta görünmemesi, yapılmadığı anlamına
  gelmez. Bu kayıt işlemi yapan kişiyi ayırt etmez (tek parola kullanılır); ne zaman ne yapıldığını gösterir.

## 4. Kuruma bildirin (en geç 72 saat)

Kişisel verilere yetkisiz birinin ulaştığı sonucuna varırsanız, öğrendiğiniz andan itibaren en geç 72 saat içinde Kişisel
Verileri Koruma Kuruluna bildirin. Bildirim Kurumun internet sitesindeki **Veri İhlali Bildirim Formu** ile yapılır.

- 72 saat içinde bütün bilgiler toplanamadıysa beklemeyin: eldeki bilgiyle bildirin, kalanını sonradan tamamlayın.
- 72 saat aşıldıysa bildirimle birlikte gecikmenin nedenini yazın.
- Bildirim gerekip gerekmediğinden emin değilseniz Kuruma ya da bir hukukçuya danışın; danışmak süreyi durdurmaz.

## 5. Etkilenen kişilere bildirin

Etkilenen kişiler (veliler, personel) belirlendikten sonra, makul olan en kısa sürede onlara doğrudan haber verin. Program
ileti göndermez; bildirim okulun kendi yoluyla (yüz yüze, telefon, yazı) yapılır. Bildirimde şunlar bulunur: ne oldu, hangi
bilgiler etkilendi, okul ne yaptı, velinin yapması gereken bir şey var mı, kime soru sorulabilir.

## 6. Kayıt tutun

Olayı, etkilerini ve alınan önlemleri aşağıdaki forma yazın ve saklayın; Kurum isterse gösterilir. Form kâğıtta ya da okulun
kendi dosyasında tutulur; bu depoya yazılmaz.

## 7. Sonrası

- Veri bozulduysa ya da silindiyse `yedek-ve-geri-yukleme.md` rehberindeki adımlarla yedekten dönün.
- [DOĞRULA] Teknik destek gerekiyorsa "Tanılama dosyası oluştur" ile bir dosya alın; bu dosyada öğrenci, veli ya da okul
  bilgisi bulunmaz.
- Olayın neden olduğunu yazın ve aynı şeyin yinelenmemesi için neyin değişeceğine karar verin (parolanın saklandığı yer,
  bilgisayarın durduğu oda, yedek klasörü).
- `yillik-guvenlik-kontrolu.md` listesini bu olaydan sonra bir kez baştan uygulayın.

## Olay kayıt formu

| Alan | Yazılacak |
|---|---|
| Şüphenin öğrenildiği gün ve saat | |
| Ne oldu | |
| Etkilenen veri türleri | |
| Etkilenen yaklaşık kişi sayısı | |
| Disk şifrelemesi açık mıydı, bilgisayar kilitli miydi | |
| Alınan önlemler ve saatleri | |
| Kuruma bildirim: yapıldı mı, gün ve saat | |
| Kişilere bildirim: yapıldı mı, gün, yöntem | |
| Olayın nedeni | |
| Yinelenmemesi için alınan karar | |

## Bu planın gözden geçirilmesi

Plan yılda bir, yıllık güvenlik kontrolüyle birlikte okunur; sorumlu kişi ya da yedek klasörü değiştiyse güncellenir.
Programın yeni bir sürümü buradaki düğme adlarını değiştirirse belge o sürümle birlikte güncellenir.

## İlgili rehberler

- `yedek-ve-geri-yukleme.md` — yedek alma ve yedekten dönme
- `yillik-guvenlik-kontrolu.md` — yılda bir yapılan kontrol
- `kvkk-2018-10-karsilik.md` — alınan önlemlerin listesi
```

## Koşu kaydı

- **Kart yazıldı (2026-12-22).** Kanıt bölümündeki ölçümler ve iki resmî metnin okunması bu oturumda yapıldı.
- **Onay (2026-12-22).** Kullanıcı: "Onaylıyorum" — üç kararda (a), iki dosyanın silinmesi dahil. Lider kimliği ölçüldü:
  `claude-fable-5-2`, efor `high`. Onaydan sonra karta tek düzeltme: L-6'da kurucu metinlerinin klasörü `apps/desktop/kurucu`
  olarak yazıldı (taslakta yanlış ad vardı; klasör ölçüldü) ve kurucunun standart düğmeleri için yazım kuralı eklendi. Dosya
  listesi, kabul ölçütü ve paket sayısı değişmedi.
- **Lider adımı 1 (2026-12-22).** `.claude/araclar/rehber-etiket-denetle.mjs` yazıldı ve üç girdide sınandı: altı rehber
  yokken `ETIKET_DENETIM bulunmayan=0` (çıkış 0); bir uydurma etiket taşıyan sınama dosyasında `bulunmayan=1` (çıkış 1; kod
  bloğu ve kod aralığı içindeki tırnaklar sayılmadı); bu kartın Ek A metninde sekiz etiket, `bulunmayan=0`. Araç 674 kaynak
  dosyasını tarar. Silinecek iki belgeye kalan atıflar yeniden ölçüldü: çapraz atıflar yalnız silinecek iki dosyanın
  kendisindedir (K1-6 ve K2-2 iki paket bitince temiz çıkar).
- **Oturumlar açıldı (2026-12-22).** P1 `y8-9-p1` ve P2 `y8-9-p2`; ikisi de `claude-opus-5-6`, efor sırasıyla `high` ve
  `medium` (`get_session` ile doğrulandı); aynı klasör, `dev` dalı.
- **P1 durdu ve sordu (2026-12-22).** Ek A'nın üçüncü işaretli cümlesi ("programda yapılan işlemler işlem kaydında görünür")
  tutmadı: yoklama girişi (`save_attendance`) ve günlük rapor (`save_daily_reports`) işlem kaydına yazmıyor (lider katalog
  dökümünden ölçtü; dökümdeki 303 işlevin 147'si yazıyor). İşçinin ölçümüne göre duyuru, takvim, sınıf, kampüs, okul bilgisi
  ve profil değişiklikleriyle on dört liste çıktısının on üçü de kayda düşmüyor (lider ayrıca ölçmedi). Cümle belgeye
  yazılmadı; düzeltilmiş metin kullanıcıya soruldu.
- **İşçi raporları ve lider denetimi (2026-12-22).** İki paket ilk turda bitti. Sahiplik: `git status --porcelain` çıktısı
  iki paketin dosya listesiyle birebir (altı yeni rehber, iki silme, altı değişiklik); ürün kodu değişmedi. Lider altı rehberi
  okudu ve ölçütleri kendisi koştu: K1-1 `19` · K1-2 durumlar sözlükten (9 Okulun işi, 6 Kısmen, 2 Kullanıcı kabul etti,
  1 Eksik, 1 Uygulanmaz; `Karşılanıyor` satırı yok) · K1-3 boş · K1-4 `12` ve `7`, işaret 0; olay planı Ek A'dan yalnız
  yazılmayan maddeyle ayrılıyor (`diff`) · K1-5, K1-7, K2-3, K2-4 0 satır · K1-6 ve K2-2 dosya yok, atıf 0 · K2-1 `10`, `6`,
  `8` · K2-6 `teknik-mimari.md` +5 / −0, öbür üçünde 5 satır · etiket aracı altı dosyada 113 etiket, `bulunmayan=0` · satır
  atıf üç kipte `"isaretsiz":0` · yeni rehberlerde CR 0. Kaynağa karşı ölçülen iddialar (hepsi tuttu): saklama sayıları
  (7 gün + 3 işlem öncesi; 3 gün + 4 hafta; 35 gün; en yeni yedek silinmez), yedek dosya adı kalıbı, kenara alınan verinin
  30 günü, kurtarma anahtarı 24 karakter, parola en az 8, kurucu ayarları (kendiliğinden açılmaz, masaüstü kısayolu yok,
  kısayol adı), kaldırma sorusunun metni, yalnız yerel adresin dinlenmesi, güncelleme aralığı 24 saat, bileşen sürümleri,
  iki pgTAP dosyasının varlığı, `motwVar` ölçümü (üç kayıtta `false`). Karşılık tablosunun `Ne istiyor` sütunu Kurul
  kararının resmî metniyle (Kurumun sitesi, 2026-12-22) on dokuz maddede karşılaştırıldı; anlam sapması yok.
- **Kartın iki kusuru (lider).** (1) K1-5, K1-7, K2-3 ve K2-4 komutları `git grep` ile yazılmıştı; `git grep` henüz izlenmeyen
  yeni dosyaları taramaz, ölçüm düz `grep` (ya da `git grep --untracked`) ile yapıldı. (2) K1-5'in yasak sözcük listesi
  veritabanı klasörünün adını da yakaladığı için P1 iki pgTAP dosyasını yol yerine adıyla ve onları koşan araçla
  (`apps/desktop/arac/pgtap-kos.ts`) gösterdi; lider iki dosyanın varlığını ayrıca ölçtü.
- **Kartın yanlış yazdığı iki olgu (P1 buldu, lider doğruladı).** K-Y8-44 madde 6 "en çok dört hafta" diyordu; kod 35 günden
  eski yedeği siler ve en yeni yedeği hiç silmez (`saklama.ts`). K-Y8-44 madde 2 "anahtar dosyada değildir" diyordu; yedek
  anahtarının şifrelenmiş kopyası dosyanın içindedir, açık hâlde yazılmaz. Rehberlerde doğrusu yazılı; kullanıcıya bildirildi.
- **Lider kararları (P2'nin üç sorusu).** Provanın uydurma kayıtlarla, gerçek kayıtlar girilmeden önce yapılması uygundur
  (K-Y8-4, K-YW-51). Akıllı Uygulama Denetimi ölçülmediği için rehbere yazılmaz. Depoda kaynağı olmayan üç Windows / GitHub
  adımı (Yüklü uygulamalar yolu, dosyanın Özellikler penceresi, sürüm sayfasındaki dosya listesi başlığı) Y8-10'da ekranda
  doğrulanır.
- **Kapılar (2026-12-22, işçiler boştayken).** `apps/web`: `npx tsc --noEmit` 0 · `npm run lint` 0 · `npx vitest run` 412 dosya,
  7524 test geçti · `npm run build` tamam. `apps/desktop`: `npm run typecheck` 0 · `npm run lint` 0 · `npx vitest run` 107 dosya,
  2103 test geçti (1072 sn; web testleriyle aynı anda koştuğu için uzun sürdü); koşu sonunda artık veritabanı süreci yok.
  Gömülü pgTAP, pencere testleri ve duman koşulmadı (ürün kodu değişmedi; lider adımı 4).
- **Düzeltme onayı (2026-12-22).** Kullanıcı yedi düzeltmeyi onayladı ("Onaylıyorum"): Ek A'da dört cümle, açık maddelerde
  madde 2 ve 6'nın doğrusu ile yeni madde 10 (K-Y8-44 altındaki REVİZYON notu). Ek A bu kartta güncellendi; iki işçiye birinci
  geri gönderim yapıldı (P1: olay planı, açık maddeler, yıllık soru — L-8; P2: yedek rehberine olay planına bağlayan cümle).
- **Birinci geri gönderimler döndü (2026-12-22).** Lider ölçtü: olay planı güncel Ek A ile birebir (`diff` boş); K1-1 `19`;
  başlıklar `12` ve `7`; açık maddeler on; 3c satırı "açık madde 4 ve 10" diyor; yasak sözcük ve BitLocker komutu taraması 0;
  etiket aracı altı dosyada 121 etiket, `bulunmayan=0`; sahiplik değişmedi. Yıllık kontrolün yeni sorusu ("Son yedek açılıyor
  mu?") denetimin neyi kanıtlamadığını da yazıyor (işçinin kaynağı: geri yükleme akışında yazma yalnız başlatma adımında
  başlar; özet ekranı için yedeğin yalnız başlığı ve ilk parçası doğrulanır). P2'nin eklediği cümledeki "yalnız kaybolduğu
  durum" sözü olay planıyla çelişti (olay planı kâğıdın kaybolmasını olay sayar); P2'ye ikinci geri gönderim yapıldı.
- **Açık iki nokta (P1 buldu).** (1) Ek A'ya bu koşuda eklenen "en geç 35 gün içinde kendiliğinden siler" cümlesi koşulludur:
  temizlik yalnız yedek alınırken çalışır (`yonetici.ts` `sakla`); düzeltilmiş cümle kullanıcıya soruldu. (2) Yıllık denetim
  listede bilgisayardaki kopyayı açar; yedek klasöründeki kopya ancak "Başka dosya seç" ile sınanır — onaydan sonra P1'e
  tek geri gönderimde birlikte yazdırılacak.
- **Rehberler arası iki çelişki (lider okumasında).** (1) Yıllık kontrol "geri yükleme denemesini okul bilgisayarında
  yapmayın" derken prova rehberinin son adımı okul bilgisayarında geri yüklemedir ve prova gerçek kayıtlardan önce bir kez
  yapılır; yıllık soru yeniden yazılacak. (2) Yedek rehberi eski kurtarma anahtarı kâğıdının saklanmasını, olay planı imha
  edilmesini söyler; olay planı metninin düzeltmesi kullanıcı onayına bağlıdır.
- **P2'nin ikinci geri gönderimi döndü (2026-12-22).** Lider ölçtü: yedek rehberinin "Kurtarma anahtarını yenileme" son
  paragrafı artık olay planıyla aynı sırayı anlatıyor (kâğıt kaybolduysa ya da anahtar / parola başkasının eline geçmiş
  olabilirse olay planı izlenir; eski kâğıt eski yedekler silindikten sonra imha edilir); "yalnız kaybolduğu" sözü 0 kez;
  başlıklar `10`, `6`, `8`; etiket aracı `bulunmayan=0`; `git status --porcelain` 16 satır. P2 iki geri gönderimle kapandı.
- **35 gün cümlesi — kullanıcı onayı ("Evet, düzelt", 2026-12-22).** Ek A'da cümle "program, kullanıldığı sürece, 35 günü
  dolduran yedekleri kendiliğinden siler" oldu (dayanak: temizlik yalnız yedek alınırken çalışır). P1'e ikinci geri gönderim
  yapıldı: olay planında aynı iki satır birebir; yıllık kontrolün "Son yedek açılıyor mu?" sorusuna yedek klasöründeki
  kopyanın "Başka dosya seç" ile denenmesi (lider kararı; kullanıcıya önceki özetlerde bildirildi, itiraz gelmedi).
- **P1'in ikinci geri gönderimi döndü; son ölçüm (lider, 2026-12-22).** Olay planı güncel Ek A ile birebir (`[DOĞRULA]`
  işaretleri çıkarılmış hâliyle `diff` boş, çıkış 0); "en geç 35 gün" 0 kez. K1-1 `19` · K1-3 boş · K1-4 `12` ve `7`, işaret 0 ·
  K1-5 0 satır · K1-6 `0` ve 0 satır · K1-7 0 satır · K2-1 `10`, `6`, `8` · K2-2 `0` ve 0 satır · K2-3 0 satır · K2-6
  `teknik-mimari.md` +5 / −0, öbür üçünde 2 + 2 + 1 satır · etiket aracı altı dosyada 124 etiket, `bulunmayan=0` · satır atıf
  üç kipte `"isaretsiz":0` · `apps/web` üç bekçi testi 3 dosya / 133 test geçti · altı rehberde CR 0 · e-posta / telefon
  taraması 0 · `git status --porcelain` 16 satır, paket listeleriyle birebir. Yıllık kontrole eklenen alt madde okundu: yedek
  klasöründeki kopya "Yedekten geri yükle" → "Başka dosya seç" ile gösterilir, denetim dosya seçilince kendiliğinden başlar,
  gerekirse "Yedeğin parolasını girin" ekranı, "Geri yüklemeden önce okuyun" görülünce "Vazgeç". İşçi adımları gerçek
  pencerede denemedi (dayanak kaynak ve bileşen testi); gerçek pencerede sınama Y8-10'dadır.
- **Açık kusur — P2'nin rehberlerinde olmayan bir adım (P1 buldu, lider kaynaktan doğruladı).** `geri-yukleme-sihirbazi.tsx`
  `dosyaSec`, dosya seçilir seçilmez `sina`yı çağırır (bileşen testi `"Başka dosya seç": seçilen dosya hemen sınanır; …`);
  "Devam" düğmesi yalnız listeden seçilen yedek içindir. Üç yerde "Başka dosya seç"ten sonra "Devam" düğmesine basılması
  yazıyor: `yedek-ve-geri-yukleme.md` "Yedekten geri yükle" yolunun 3. adımı ve yeni bilgisayar yolunun 3. adımı;
  `acil-durum-provasi.md` ev bilgisayarı bölümünün 3. adımı. P2 iki geri gönderimini kullandı (ikisi de başka konudaydı ve
  kapandı); üçüncü gönderim kullanıcıya soruldu.
- **P2'ye üçüncü geri gönderim — kullanıcı onayı ("Evet, gönder", 2026-12-22); döndü, lider ölçtü.** Üç adım düzeldi: yedek
  rehberinin birinci yolunda "Devam" yalnız listeden seçilen yedek için yazıyor, "Başka dosya seç" ile gösterilen dosyada
  "program dosyayı hemen denetler ve dosya uygunsa sonraki ekran kendiliğinden açılır"; yeni bilgisayar yolunun ve prova
  rehberinin 3. adımlarında "Devam" kalktı. Altı rehberde "Başka dosya seç" geçen beş satırın hiçbirinde ardından "Devam"
  istenmiyor. Ölçüm: başlıklar `10`, `6`, `8`, `12`, `7`; etiket aracı 124 etiket, `bulunmayan=0`; satır atıf (belgeler)
  `"isaretsiz":0`; K2-3 0 satır; CR 0; `git status --porcelain` gönderimden önceki listeyle aynı (16 satır); olay planı Ek A ile
  birebir; `apps/web` üç bekçi testi ve `geri-yukleme-sihirbazi.test.tsx` 4 dosya / 177 test geçti.
- **Kapıların durumu.** Tam kapılar (web `tsc`, `lint`, `vitest` 412 dosya / 7524 test, `build`; masaüstü `typecheck`, `lint`,
  `vitest` 107 dosya / 2103 test) birinci geri gönderimlerden önce koşuldu; sonrasında yalnız `docs/runbooks` altındaki altı
  rehber değişti (`.md`), bu yüzden tam kapılar yinelenmedi — her düzeltmeden sonra bekçi testleri, etiket aracı ve satır atıf
  taraması koşuldu. Gömülü pgTAP, pencere testleri, duman ve sanal makine koşulmadı (ürün kodu değişmedi; L-7).
- **Koşunun commit'i.** Olay planının son hâli kullanıcıya gösterildi (K-Y8-43). Kullanıcı: "Evet, commit at" → yerel commit
  `33da0424` (16 dosya: altı yeni rehber, iki silme, atıfları güncellenen altı dosya, lider aracı, bu kart).
- **Lider adımı 6 — kapanış belgeleri (kullanıcı: "Evet, hazırla"; 2026-12-22).** `CLAUDE.md`: geçiş takvimine Y8-9 notu
  (altı rehberin yeri; olay planı metninin değişikliği onay ister; rehbere yazılan düğme ve ekran adları araçla, adım sırası
  ürünün koduyla ölçülür). `teknik-mimari.md` §19: Y8-9 satırı. Aşama planı: karar paragrafına Y8-9'un kapanışı ve
  K-Y8-42 … K-Y8-44; sonraki karar numarası K-Y8-45. Y8-10'a devredenler: rehber adımlarının gerçek pencerede ve gerçek
  kurulumda sınanması; kaynağı olmayan üç Windows / GitHub adımının ekranda doğrulanması (Yüklü uygulamalar yolu, dosyanın
  Özellikler penceresi, sürüm sayfasındaki dosya listesi); dağıtım deposunda kurucunun görünmesi (taslak `v0.9.0`
  yayımlanınca). Ayrı karta devredenler: işlem kaydının kapsamadığı işlemler; 24 saati geçen kura taslağının silinmesi;
  `apps/web/src/features/privacy/messages.ts` içindeki yedek süresi metni ve kapalı kopya ekranındaki kaldırma sorusunun
  adı; `teknik-mimari.md` §8.7'deki eski geri yükleme paragrafı. **Y8-9 KAPANDI.**
