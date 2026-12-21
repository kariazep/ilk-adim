# Y8-1 — Dosya sızıntısı ve açılış hata ekranı

> **DURUM:** KAPANDI 2026-12-17, yerel commit `533049ee` (sonuçlar "Koşu kaydı"nda). ONAYLI 2026-12-17 — kullanıcı "Y8-1 kartını K-Y8-19 için (a) seçeneğiyle onaylıyorum". Onay; kartın tamamını,
> K-Y8-19 (a)'yı ve "A3 — Metinler" bölümündeki cümleleri kapsar.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.
> Bu kart hem plan hem brief kaynağıdır: "Ortak kurallar" her brief'e birebir girer.
>
> **Aşama planı:** `docs/superpowers/plans/2026-12-16-y8-dagitim-ve-veri-guvenligi-plani.md` (Y8-1 satırı; ONAYLI
> 2026-12-16). **Devirler:** Y7-10 ("Değiştir"de kalan eski dosya; gerçek veri girilmeden önce biter) · K-Y7-31 (a)
> (açılış hata ekranında tanılama düğmesi; Y8 planında Y8-1'e alındı) · Y7-10 kapsam dışı bulguları (gece işi adı,
> tutanak başlığı).

**Hedef:** Bu koşunun sonunda (1) öğrenci evrakı, sürücü belgesi, sürücü fotoğrafı ya da okul logosu yenilendiğinde eski
dosya bilgisayarın diskinde kalmaz; yeni kayıt başarısız olursa eski dosya yerinde durur; (2) program açılamadığında Windows
hata kutusu çıkıp program kapanmaz, kendi penceresinde nedenini söyleyen bir ekran açılır ve kullanıcı oradan tanılama
dosyasını kaydedebilir; (3) tanılama dosyasında gece işinin, sunucu programının ve hata türünün adı okunur; (4) PDF
belgelerinde bölüm başlığı sayfa sonunda tek başına kalmaz.

**Yaklaşım:** Eski dosya silme, projede çalışan örneği (`manage-guardian-documents` `handleFinalize`) izler: eski yol yazmadan
önce veritabanından okunur, kayıt ve işlem kaydı yazıldıktan sonra silinir. Logoda sunucu değişikliği gerekmez: dosya adı
uzantısız tek ada iner, yenisi eskisinin üstüne yazılır. Hata ekranı yeni bir açılış aşamasıdır (`hata`); kapı sayfası onu
çizer, yeni köprü kanalı açılmaz. Son iki iş birer küçük kural düzeltmesidir.

---

## Kanıt (lider ölçümü, 2026-12-16, HEAD `bd96ba11`)

| Konu | Yer | Ölçüm |
| --- | --- | --- |
| Öğrenci evrakı yenileme | `supabase/functions/manage-child-documents/index.ts` `handleFinalize` | `child_documents` satırına yeni `file_path` yazılır; eski yol okunmaz, dosya silinmez. Her yükleme yeni kimlikle (`crypto.randomUUID()`) ayrı dosyadır |
| Sürücü belgesi ve fotoğrafı yenileme | `supabase/functions/manage-driver-documents/index.ts` `handleFinalize` | İki dal (`driver_documents.file_path`, `drivers.photo_path`) aynı kusuru taşır. `drivers` yazma hakkı yalnız `photo_path` kolonundadır |
| Doğru örnek | `supabase/functions/manage-guardian-documents/index.ts` `handleFinalize`; `manage-child` `set-photo` (Y7-10 P5) | Eski yol önce okunur; kayıt + işlem kaydı yazıldıktan sonra, yol farklıysa silinir; silme hatası yalnız günlüğe düşer. `set-photo` ayrıca eski yolun o kişinin klasöründe olduğunu denetler |
| Öbür "Değiştir" yolları | `manage-finance-documents`, `manage-payment-receipts`, `manage-media`, `manage-bulletin-photos` | Gelir-gider belgesi eskisini zaten siler; dekont, galeri ve bülten fotoğrafında "yenisi eskisinin yerine" yoktur (her biri ayrı kayıttır) |
| Okuma hakkı | `supabase/migrations` `grant select` satırları | `service_role` üç tabloda da (`child_documents`, `driver_documents`, `drivers`) okuyabilir; migration gerekmez |
| Logo | `apps/web/src/features/settings/api.ts` `uploadOrganizationLogo` | Yol `<okul>/logo.png` ya da `<okul>/logo.jpg`. Aynı türde yenileme üstüne yazar; tür değişince eski dosya kalır |
| Logonun silinmesi | `apps/desktop/src/cekirdek/gecit/dosya-uclari.ts` `sil` | Ağ geçidi silmeyi yalnız sunucu yetkisiyle kabul eder; ekran logoyu kendisi silemez |
| Logoyu okuyanlar | `_shared/pdf-yazici.ts` `logoGom`, `manage-attendance-alerts` `tryEmbedLogo`, ekranlar (`<img>`) | Tür önce dosyanın içerik türünden anlaşılır, uzantı yalnız yedektir; `organizations.logo_url` tam adresi taşır |
| Açılış hatası | `apps/desktop/src/ana/giris.ts` `arkaUcuAc` | Arka uç düşünce `dialog.showErrorBox` + çıkış 5. Pencere o sırada açıktır (kapı sayfası arka uçtan önce yüklenir) |
| Öbür hata kutuları | aynı dosya `veriKokuHazirMi`, `hazirOlunca` (arayüz yok), `beklenmeyenHata` | Veri klasörü güvenilmez (pencereden önce, çıkış 6) · program dosyaları eksik (çizilecek sayfa yok, çıkış 4) · beklenmeyen hata (çıkış 1) |
| Tanılama köprüsü | `apps/desktop/src/ana/kopruler/tanilama.ts` | Kapı sayfasından çağrılabilir, arka uç yokken çalışır (disk satırına "okunamadı" yazar). Kanal sayısı 21, değişmez |
| "Kapat" düğmesi | Lider deneyi: Electron 45.7.0, `sandbox: true`, sayfada `window.close()` | Pencere kapandı, süreç 0 ile çıktı (`SONDA_PENCERE_KAPANDI`, `cikis=0`) — yeni kanal gerekmez |
| Gece işi adı | `apps/desktop/src/cekirdek/tanilama/ayikla.ts` `UZUN_KIMLIK`, `zamanlayici/isler.ts` `SESSIZ_ISLER` | 20 ve daha uzun kesintisiz dizi atılır; üç gece işinin adı 21, 24 ve 22 karakterdir |
| Aynı kuralın öbür kurbanları | `ef-kabuk.ts` (`program`), `arka-uc.ts` `hataOzeti` (`ad`) | 15 sunucu programının 7'sinin adı 22 – 25 karakter; açılış hatasının türü (`ad`) izinli anahtar değil. Yani hata ekranından alınan dosyada hatanın TÜRÜ okunmaz |
| Başlık sayfa sonunda | `supabase/functions/_shared/pdf-yazici.ts` `heading` | Yalnız başlığın kendi yüksekliği (punto × 1,35 + 10) kadar yer arar; ardından gelen metin 14,2, imza satırı 40 nokta ister ve tek başına yeni sayfaya geçer |
| Tabanlar (Y7-10 kapanışı) | Y7-10 kartı "Koşu kaydı" | Masaüstü vitest 78 dosya / 1 288 · e2e 166 · gömülü pgTAP 116 / 4 957 · web vitest 394 / 7 230 · migration 293 |

## Kullanıcı kararı

- **K-Y8-19 — Windows hata kutusunda kalan üç durum.** Plan "Windows hata kutusu yerine ekran" der. Arka ucun bütün açılış
  hataları (veritabanı, güvenlik anahtarları, "zaten çalışıyor") ekrana taşınır. Üç durum kalır: veri klasörü güvenilmez,
  program dosyaları eksik, çalışırken beklenmeyen hata.
  - **(a) Önerilen — üçü kutuda kalır.** İlk ikisinde ekran çizilemez: pencere henüz yoktur ya da çizilecek sayfanın kendisi
    eksiktir. Üçüncüsünde programın içi bozulmuş olabilir; bozuk hâlde çalışmayı sürdürmektense kapanması güvenlidir.
    Program yeniden açılınca tanılama dosyası Profilim'den alınır, hatanın kaydı günlükte durur.
  - (b) Beklenmeyen hatada da ekran açılır. Daha çok iş (bir paket büyür) ve bozuk durumda veri yazma tehlikesi vardır.

## Lider kararları

- **G1 — Silme sırası:** eski yol oku → yeni kaydı yaz → işlem kaydını yaz → eski dosyayı sil. Yazma adımlarından biri
  düşerse silme HİÇ çağrılmaz. Silme düşerse işlem başarılı sayılır; günlüğe yalnız program adı, kova ve hata iletisi
  yazılır, **yol yazılmaz**.
- **G2 — Güvenlik denetimi:** eski yol yalnız yeni dosyanın klasörüyle aynı klasördeyse (`folder + '/'` ile başlıyor, kalan
  kısımda `/` yok) ve yeni yoldan farklıysa silinir. Veritabanındaki bozuk bir değer başka birinin dosyasını sildiremez.
- **G3 — Logo tek ada iner:** `<okul>/logo` (uzantısız). Dosyanın türü kayıttaki içerik türünde durur. Sunucu, ağ geçidi ve
  erişim kuralı değişmez. Sonuç: yeni logo yüklenip okul kaydı yazılamazsa, sonraki açılışta yeni logo görünür (bugün aynı
  türde yenilemede de böyledir); eski logonun ayrıca saklanması yoktur. Gerçek kurulum olmadığı için eski adlı dosyalar için
  temizlik yazılmaz.
- **G4 — Hata ekranında "Yeniden dene" yoktur.** Üç nedenin de çözümü programı ya da bilgisayarı yeniden başlatmaktır.
  "Yedekten geri yükle" Y8-4'te eklenir.
- **G5 — Hata ekranı açıkken program açık kalır;** "Kapat" ya da pencerenin çarpısı programı olağan yoldan kapatır (çıkış 0).
  `--duman` koşusunda davranış değişmez: stderr `DUMAN_ARKA_UC_HATASI`, çıkış 5. Windows oturumu biterken düşen açılışta da
  değişmez (ekran yok, çıkış 5).
- **G6 — Tanılama ayıklaması kapalı listeyle genişler:** 20 karakter kuralı gevşetilmez. Yalnız `is` anahtarında üç gece işi
  adı, yalnız `program` anahtarında yedi uzun sunucu programı adı, yalnız `ad` anahtarında `…Hatasi` / `…Error` biçimli hata
  türü geçer. Hata türünün dosyada bulunması K-Y7-25 (a) ile onaylıdır. `ad`, izinli anahtarlar kümesine GİRMEZ.
- **G7 — Başlık payı ortak yazıcıda düzelir:** `heading` kendi yüksekliğine ek olarak 40 nokta (bir imza satırı; iki metin
  satırından fazla) yer arar. Kura tutanağı, kayıt belgeleri ve makbuz aynı yazıcıyı kullanır; çağıranlar değişmez.
- **G8 — Sayımlar:** masaüstü vitest 78 → 80 dosya · web vitest 394 → 396 dosya · e2e 166 → 171 · köprü kanalı 21 ·
  migration 293 · pgTAP 4 957.

---

## Arayüzler (önceden sabit)

### A1 — Açılış durumu (`packages/shared/src/masaustu-kopru.d.ts`, P2)

```ts
/** Y8-1: arka uç açılamadı. `veritabani`: yukarıdaki ikisi dışındaki her hata. */
export type AcilisHataNedeni = 'veritabani' | 'sirlar' | 'veri-koku-kullanimda';
```

`AcilisDurumu` birleşimine `| { asama: 'hata'; neden: AcilisHataNedeni }` eklenir. `IlkadimKoprusu` DEĞİŞMEZ.

`apps/desktop/src/ana/kurallar/acilis-hatasi.ts` (yeni, saf; Electron ithal etmez):

```ts
export function acilisHataNedeni(hata: unknown): AcilisHataNedeni;
// SirHatasi → 'sirlar' · VeriKokuKullanimdaHatasi → 'veri-koku-kullanimda' · başka her şey → 'veritabani'
```

`giris.ts` `acilisDurumu` önceliği: `sir-kurtarma` → **`hata`** → `aciliyor` → … Sır kurtarmadan sonraki yeniden başlatma
(`arkaUcuAc`) hata durumunu sıfırlar; yine düşerse `hata` aşamasına geçilir.

### A2 — Hata ekranı (`apps/web/src/features/masaustu/acilis-hatasi.tsx`, yeni, P2)

```ts
export function AcilisHatasi(props: {
  neden: AcilisHataNedeni;
  kopru: Pick<IlkadimKoprusu, 'tanilamaKaydet'>;
  kapat?: () => void; // varsayılan: window.close()
}): ReactElement;
```

Sayfanın tek `h1`'i başlıktır. Birincil düğme "Tanılama dosyası kaydet" (kaydederken `loading`, ikinci tık çağrı üretmez),
ikincil düğme "Kapat". Sonuç ekranın içinde yazılır (kapı sayfasında bildirim alanı yoktur): kaydedildi → `role="status"`,
hata → `role="alert"`, vazgeçildi → hiçbir şey. `acilis-kapisi.tsx` `hata` aşamasında yoklamayı durdurur ve bu ekranı çizer.
Bugünkü "Uygulama durumu okunamadı" ekranı (köprü yanıt vermezse) ayrı kalır.

### A3 — Metinler (BİREBİR; `MASAUSTU_METIN.acilisHatasi`)

| Anahtar | Metin |
| --- | --- |
| `baslik` | İLK ADIM açılamadı |
| `nedenler.veritabani` | Veritabanı başlatılamadı. Bilgisayarı yeniden başlatıp uygulamayı tekrar açın. |
| `nedenler.sirlar` | Uygulamanın güvenlik anahtarları okunamadı. Uygulama bu bilgisayarda başka bir Windows kullanıcısıyla kurulmuş olabilir. |
| `nedenler['veri-koku-kullanimda']` | İLK ADIM zaten çalışıyor ya da düzgün kapanmadı. Uygulamayı kapatın, birkaç saniye bekleyip yeniden açın. |
| `destek` | Sorun sürerse tanılama dosyasını kaydedip destek aldığınız kişiye iletin. Dosyada öğrenci, veli ya da okul bilgisi bulunmaz. |
| `kaydet` | Tanılama dosyası kaydet |
| `kapat` | Kapat |

Sonuç iletileri var olan `MASAUSTU_METIN.tanilama.kaydedildi` ve `.hata`dır. `ANA_MESAJLAR.hata` içinden kullanılmaz kalan
`arkaUc`, `sirlar`, `veriKokuKullanimda` silinir (`mesajlar.test.ts` beklentisi de).

---

## Ortak kurallar (her brief'e birebir girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine dokun;
  başka dosya gerekiyorsa ya da kart belirsizse tahmin yürütme — dur ve lidere sor.
- Depo dosyalarını yalnız Edit / Write aracıyla değiştir (oturumun "auto mode" notu depo dosyaları için geçersizdir);
  scratchpad serbest. Bash heredoc ile depo dosyası YAZMA, `sed -i` KULLANMA. Commit, dal değişimi, push, `npm install`,
  `supabase` komutları, `electron-builder` ve `graphify update` KOŞMA. Alt ajan ya da yeni oturum başlatma. `.claude/` altına
  yazma. `npm run build` yalnız paketinde açıkça izin verilen anda koşulur.
- Kod sorusunda ilk `grep`'ten önce `graphify query "<soru>"` koş (depo kökünden).
- `apps/desktop`: TypeScript, göreli ithaller `.ts` uzantısıyla; `enum`, `namespace`, kurucu parametre özelliği yok; yeni npm
  paketi yok. Electron yalnız test yardımcısıyla ya da `node arac/electron-kos.ts` ile ve `ILKADIM_VERI` (mutlak, yalnız
  ASCII, o koşuya ait geçici klasör) verilerek açılır. `IlkAdim.exe` ve kurucu ASLA çalıştırılmaz; `C:\ProgramData` altına
  yazılmaz; disk şifrelemesi, saat ve ağ ayarı değiştirilmez; sanal makine başlatılmaz; `.env` okunmaz.
- Önce test: her davranış önce KIRMIZI görülür, sonra geçirilir; rapor kırmızı çıktıyı senaryo başına özetler. Testi geçirmek
  için beklenti gevşetme, test atlama, zaman aşımı büyütme YOK.
- Nesne yolu, imzalı adres, belirteç, anahtar, parola, kişi ve okul adı günlüğe, test çıktısına ve rapora YAZILMAZ.
- Görünen her metin i18n nesnesinden gelir ve A3 ile birebirdir. Ham hex renk, rastgele ölçü, `dark:`, ham `<button>` yok.
- Yoruma ve test başlığına satır numarası yazılmaz. Depo kökünden `node .claude/araclar/satir-atif-tara.js --ozet`,
  `--basliklar --ozet`, `--belgeler --ozet` → `"isaretsiz":0`. Test kimlikleri `AH-1` biçimindedir.
- Yalnız kendi başlattığın süreçleri kapat; sonda sana ait `electron.exe`, `postgres.exe`, `postgrest.exe` kalmadığını göster.
- Bitince typecheck ve test: `apps/web` içinde `npx tsc --noEmit`, `npm run lint`, hedefli `npx vitest run <dosya>`;
  `apps/desktop` içinde `npm run typecheck`, `npm run lint`, hedefli `npx vitest run <dosya>`. `tsc` başka paketin yarım
  işinden hata verirse o dosyaya dokunma, raporla.
- Rapor: değişen dosyaların tam listesi · kabul tablosunun her satırı için komut + çıktı özeti · kırmızı kanıtı · karttan
  sapma · kapsam dışı bulgular.

## Sıra

Üç oturum birlikte açılır; pencere testi (e2e) ve web derlemesi ortak klasöre yazdığı için **sırayla** kullanılır:

1. **P1** ve **P3** hemen başlar. Pencere testi sırası P1'dedir.
2. **P2** hemen yalnız adım 1'i yapar (yeni dosyalar ve ekleme; derlemeyi bozmaz). Adım 2'ye liderin "sıra sende"
   iletisinden sonra geçer; lider onu P1'in pencere testleri bitince yazar.
3. P3'ün `pdf-programlari` koşusu da lider iletisiyle, pencere testi koşmuyorken yapılır.

---

## P1 — Dosya yenilemede eski dosyanın silinmesi (Opus 5.5, efor `high`)

**Dosyalar:** `supabase/functions/manage-child-documents/index.ts` · `supabase/functions/manage-driver-documents/index.ts` ·
`apps/web/src/features/settings/api.ts` · `apps/web/tests/features/settings-logo.test.ts` ·
`apps/web/tests/functions/evrak-degistir-silme.test.ts` (yeni) · `apps/desktop/tests/e2e/dosyalar.spec.ts`

**Adımlar**

- [ ] 1. `evrak-degistir-silme.test.ts`: `manage-child-foto-silme.test.ts` kalıbıyla iki programı gerçekten koşturur (`Deno` ve
  supabase-js sahte; yükleme imzası programın kendi `request-upload` yanıtından alınır). ED-1 … ED-6, üç dalın her biri için
  (öğrenci evrakı, sürücü belgesi, sürücü fotoğrafı). ED-1 KIRMIZI görülür.
- [ ] 2. `dosyalar.spec.ts`: D-12, D-13, D-14 yazılır (D-9'dan ÖNCE; D-9 son kalır). Kod değişmeden
  `npm run derle && npx playwright test dosyalar` → üçü KIRMIZI.
- [ ] 3. İki programın üç dalı G1 ve G2'ye göre düzeltilir. `drivers` güncellemesine `photo_path` dışında kolon EKLENMEZ. Öbür
  eylemler (`request-upload`, `sign-view`, `delete`) ve `absence-notice` dalı değişmez.
- [ ] 4. `uploadOrganizationLogo` yolu `` `${orgId}/logo` `` olur; `LOGO_EXTENSIONS` kullanılmaz kalır ve silinir. İşlevin
  üstündeki yorum güncellenir (neden uzantısız). `settings-logo.test.ts` beklentileri yeni yola çevrilir; jpeg testi
  "tür değişse de yol aynı" iddiasına döner.
- [ ] 5. `npm run build` (bir kez, bu pakette izinli) → `npm run derle && npx playwright test dosyalar` → yeşil. Lidere "pencere
  testi bitti" raporu.

**Kabul ölçütü**

| No | Ölçüt | Komut → beklenen |
| --- | --- | --- |
| ED-1 | Yenilemede sıra: eski yol okuması → kayıt yazımı → işlem kaydı → eski yolla TEK silme; yanıt 200 | `npx vitest run tests/functions/evrak-degistir-silme.test.ts` → geçti; önce kırmızı |
| ED-2 | İlk yükleme (eski yol yok) → silme çağrısı 0 | aynı |
| ED-3 | Aynı yol ikinci kez gelirse → silme 0 (yeni dosya silinmez) | aynı |
| ED-4 | Kayıt yazımı düşer → 500, silme 0; işlem kaydı düşer → 500, silme 0 | aynı |
| ED-5 | Silme düşer → yanıt yine 200; günlük satırında yol yok | aynı |
| ED-6 | Eski yol başka bir kişinin klasöründeyse → silme 0 | aynı |
| D-12 | Öğrenci evrakı "Değiştir": `documents` kovasındaki dosya sayısı aynı, eski baytlar diskte yok, yenisi var, "Görüntüle" yenisini açar | `npx playwright test dosyalar` → geçti; önce kırmızı |
| D-13 | Sürücü (tohumdaki sürücü): belge ve fotoğraf yenileme; aynı üç iddia iki dosya için | aynı |
| D-14 | Logo PNG → JPG: `org-logos` dosya sayısı aynı, eski baytlar yok, herkese açık adresin içerik türü `image/jpeg`, menüde çizilir | aynı |
| P1-k | Mevcut testler bozulmadı | `npx vitest run tests/features/settings-logo.test.ts tests/functions tests/ef-cors-guard.test.ts tests/routes/settings-organization.test.tsx` → geçti |

## P2 — Açılış hata ekranı (Opus 5.5, efor `high`, `frontend-design` becerisiyle)

**Dosyalar:** `packages/shared/src/masaustu-kopru.d.ts` · `apps/desktop/src/ana/giris.ts` ·
`apps/desktop/src/ana/kurallar/acilis-hatasi.ts` (yeni) · `apps/desktop/src/mesajlar/ana.ts` ·
`apps/desktop/tests/acilis-hatasi.test.ts` (yeni) · `apps/desktop/tests/mesajlar.test.ts` ·
`apps/desktop/tests/e2e/acilis-hatasi.spec.ts` (yeni) · `apps/web/src/features/masaustu/acilis-hatasi.tsx` (yeni) ·
`apps/web/src/features/masaustu/acilis-kapisi.tsx` · `apps/web/src/features/masaustu/messages.ts` ·
`apps/web/src/routes/dev/showcase/acilis-section.tsx` · `apps/web/tests/features/masaustu/acilis-hatasi.test.tsx` (yeni) ·
`apps/web/tests/features/masaustu/acilis-kapisi.test.tsx` · `teknik-mimari.md`

**Adımlar**

- [ ] 1. (Hemen) `AcilisHataNedeni` türü, `MASAUSTU_METIN.acilisHatasi`, `acilis-hatasi.tsx` ve testi; `acilis-hatasi.ts` kuralı
  ve testi. `AcilisDurumu` birleşimine, `acilis-kapisi.tsx`e ve `giris.ts`e bu adımda DOKUNULMAZ. Bitince lidere yaz, bekle.
- [ ] 2. (Lider iletisinden sonra) `AcilisDurumu`ya `hata`; kapı sayfası ve testleri; vitrine üç nedenin örneği.
- [ ] 3. `giris.ts`: `arkaUcuAc`ın hata dalı A1 ve G5'e göre; dosya başındaki açılış sırası yorumu (8. madde, sır kurtarma
  maddesi) güncellenir. K-Y8-19 (a): öbür üç kutu değişmez.
- [ ] 4. `acilis-hatasi.spec.ts`: AH-5 ve AH-6. `npm run build` (izinli) → `npm run derle && npx playwright test acilis-hatasi
  yasam-dongusu kilit ilk-acilis`.
- [ ] 5. `apps/desktop` içinde `npm run ui:tara`, `npm run ui:dugme`. `teknik-mimari.md`: §21'deki açılış sırası ve
  `arka-uc-hatasi` / `arayuz-yok` günlük satırları (hata artık ekranda; kalan üç kutu), §21.12'deki "Bilinen açık (Y8)"
  cümlesi (dört yol artık siler; logo tek ad), §21.15 (dosya hata ekranından da alınır; G6'nın üç
  anahtarı).

**Kabul ölçütü**

| No | Ölçüt | Komut → beklenen |
| --- | --- | --- |
| AH-1 | Kural: `SirHatasi` → `sirlar`, `VeriKokuKullanimdaHatasi` → `veri-koku-kullanimda`, `SurecHatasi`, `GocHatasi`, düz `Error`, dize → `veritabani` | masaüstü `npx vitest run tests/acilis-hatasi.test.ts` → geçti |
| AH-2 | Ekran: üç nedenin metni birebir, tek `h1`; kaydedildi `status`, hata `alert`, vazgeçildi sessiz; köprü fırlatırsa hata; çift tık tek çağrı; "Kapat" verilen işlevi bir kez çağırır | web `npx vitest run tests/features/masaustu` → geçti |
| AH-3 | Kapı: `aciliyor` → `hata` gelince ekran çizilir, yoklama durur; ekrandaki kaydet düğmesi köprüyü çağırır | aynı; önce kırmızı |
| AH-4 | Kanal sayısı 21, kalan kutular `ANA_MESAJLAR`dan | `npx vitest run tests/ana-bekcisi.test.ts tests/mesajlar.test.ts` → geçti |
| AH-5 | Bozuk küme: tohumlu kökte `pg\global\pg_control` kenara taşınır → hata ekranı (veritabanı metni) · "Tanılama dosyası kaydet" → seçilen yola yazılır, içinde `arka-uc-hatasi` satırı var, veri kökü yolu yok · "Kapat" → süreç 30 sn içinde 0 ile çıkar, o köke ait `postgres` / `postgrest` süreci 0 · **`pg` klasörü ve kurulum işareti yerinde**; taşınan dosya geri konunca aynı kök olağan açılır ve öğrenciler yerindedir | `npx playwright test acilis-hatasi` → geçti |
| AH-6 | Boş şablonda bozuk `sirlar.bin` (kurtarma yok) → hata ekranı (güvenlik anahtarı metni); pencere çarpıyla kapatılınca program kapanır | aynı |
| AH-7 | Duman davranışı aynı: bozuk sır → çıkış 5 ve `DUMAN_ARKA_UC_HATASI`; kurtarma ekranı (L-13) aynı | `npx playwright test yasam-dongusu kilit ilk-acilis` → geçti, beklenti değişmeden |

AH-5 ve AH-6 için kırmızı koşu istenmez: bugünkü kod gerçek Windows kutusu açıp beklerdi. Kırmızı kanıtı AH-3'tür.

## P3 — Tanılama adları ve başlık payı (Opus 5.5, efor `medium`)

**Dosyalar:** `apps/desktop/src/cekirdek/tanilama/ayikla.ts` · `apps/desktop/tests/tanilama-ayikla.test.ts` ·
`supabase/functions/_shared/pdf-yazici.ts` · `apps/desktop/tests/pdf-yazici-baslik.test.ts` (yeni)

**Adımlar**

- [ ] 1. `ayikla.ts`: G6. Gece işi adları `SESSIZ_ISLER`den gelir; yedi program adı dosyada sabit listedir. Testler TA-12 … TA-15.
- [ ] 2. `pdf-yazici.ts` `heading`: G7. 40 değeri adlandırılmış sabittir ve `signatureLine` de onu kullanır. Test, `PdfYazici`yi
  çizim çağrılarını sayfasıyla kaydeden sahte belge ve yazı tipiyle kurar (`npm:` ithalleri `vi.mock` ile `pdf-lib`e bağlanır).
- [ ] 3. Lider iletisinden sonra `npx vitest run tests/pdf-programlari.test.ts`.

**Kabul ölçütü**

| No | Ölçüt | Komut → beklenen |
| --- | --- | --- |
| TA-12 | Üç gece işinin adı `is` anahtarında geçer; aynı değer başka izinli anahtarda (`tur`) `[çıkarıldı]` | `npx vitest run tests/tanilama-ayikla.test.ts` → geçti; önce kırmızı |
| TA-13 | Sabit program listesi, `supabase/functions` altındaki adı 20+ karakter olan klasörlerle birebir aynı (7); hepsi `program` anahtarında geçer | aynı |
| TA-14 | `ad`: `SurecHatasi`, `VeriKokuKullanimdaHatasi`, `TypeError` geçer; `Zehir Ornek`, `ZehirOrnekVeli`, 24 karakterlik rastgele dize `[çıkarıldı]`; `DIZE_IZINLI_ANAHTARLAR` içinde `ad` yok | aynı |
| TA-15 | `is` ve `program` anahtarında listede olmayan 20+ karakterlik değer `[çıkarıldı]`; var olan TA-1 … TA-11 beklentisi değişmeden geçer | aynı |
| PB-1 | Sayfada kalan yer 0 – 120 nokta arasında birer birer denenir: başlık ile ardından gelen metin satırı, başlık ile ardından gelen imza satırı HER durumda aynı sayfada | `npx vitest run tests/pdf-yazici-baslik.test.ts` → geçti; önce kırmızı |
| PB-2 | Yer yetiyorsa yeni sayfa açılmaz (başlık + 40 nokta tam sığınca sayfa sayısı 1) | aynı |
| PB-3 | Gerçek programlarla üretilen PDF'ler: mevcut testler beklenti değişmeden geçer; belge başına sayfa sayısı önce / sonra rapora yazılır | `npx vitest run tests/pdf-programlari.test.ts` → geçti |

---

## Review Focus (gözden geçirme odağı)

1. **Dosya yenilenirken kayıt yarıda kalır.** Beklenen: eski belge durur, ekran hata gösterir. → ED-4
2. **Kullanıcı aynı dosyayı iki kez gönderir ya da istek yinelenir.** Beklenen: yeni dosya silinmez. → ED-3
3. **Hata ekranı açıkken program yeniden açılmak istenir.** Beklenen: ikinci pencere açılmaz, hata ekranı öne gelir. → lider
   pencerede dener (tek örnek kilidi değişmez)
4. **Açılış sürerken pencere kapatılır ve o sırada arka uç düşer.** Beklenen: program asılı kalmaz. → `ilk-acilis` E5 ve
   liderin `kapanistaDurdur` okuması
5. **Tanılama dosyasına yeni geçen üç anahtardan kişi bilgisi sızar.** Beklenen: yalnız kapalı listedeki adlar. → TA-14, TA-15

## Lider adımları

1. Onaydan sonra karar karta ve plana yazılır; üç oturum açılır, `get_session` ile model ve efor doğrulanır.
2. Her paket: `git diff` okuması, dosya listesi denetimi, kabul tablosunun liderce yeniden koşulması. Sıra iletileri.
3. Tam kapılar (işçiler boştayken): web `tsc`, `lint`, `build`, `vitest` · masaüstü `typecheck`, `lint`, `vitest`, `e2e`, `duman` ·
   `npx -y deno@2.9.6 check` 15 program · satır atıf üç kip 0. Veritabanı ağacı değişmediği için pgTAP koşulmaz.
4. Gerçek pencerede bakış: üç nedenin ekranı açık ve koyu temada; AH-5'te kaydedilen tanılama dosyası okunur; birden çok
   sayfalı bir kura tutanağı açılıp başlıklara bakılır.
5. `graphify update .` · "Koşu kaydı" · hafıza · 5 satırlık özet → kullanıcı onayıyla tek yerel commit (push Y8-7'ye dek yok).

Sanal makine turu bu koşuda yoktur; değişiklikler Y8-6 ve Y8-10 turlarında paketli programda da ölçülür.

## Kapsam dışı

- Hata ekranında "Yedekten geri yükle" (Y8-4) · açılıştaki `geri-yukleniyor` aşaması (Y8-4).
- Dosya yüklenip kayıt yazılamadığında diskte kalan YENİ dosya (bugünkü davranış; ekranda hata görünür). Yazmaya değer
  bulunursa ayrı iş olur.
- Devamsızlık yazısının kendi PDF yazıcısı (`manage-attendance-alerts`): iki sayfayı aşan yazı üretmez, başlığı değişmez.

---

## Koşu kaydı

- **2026-12-17 — Onay.** K-Y8-19 = (a): veri klasörü güvenilmez, program dosyaları eksik ve beklenmeyen hata Windows
  kutusunda kalır. P1, P2 (yalnız adım 1) ve P3 açılıyor.
- **2026-12-17 — P1 KABUL (geri gönderim 0; pencere testini lider tam kapıda yeniden koşar).** Önce kırmızı: ED-1 ve ED-5 üç
  dalda düştü; silme kapalıyken D-12, D-13 ve D-14 "eski dosya diskte kalmadı" iddiasından düştü (yeni dosya diskteydi).
  D-13 belge adımında durduğu için sürücü fotoğrafının kırmızısı yalnız birim testindedir. Liderin koşusu: 14 dosya / 278
  test geçti; işçinin pencere testi 13 / 13.
  - Sapma: P1'de bir yerine iki web derlemesi (lider izni; pencere testi kurulumu bayat derlemeyi reddetti).
  - D-14'te yükleme bitişi Ayarlar'daki görselden, "menüde çizilir" iddiası program yeniden açılınca ölçülür: menü, logo
    yüklenince okul bilgisini yeniden çekmez.
  - Kapsam dışı bulgular: menüdeki logo yüklemeden sonra ancak program yeniden açılınca yenilenir (önceden de böyleydi) ·
    `manage-driver-documents` içinde önceden kalma bayat satır atfı.
- **2026-12-17 — P2 adım 1 ve P3 adım 1 – 2 KABUL.** Liderin koşusu: AH-1 4 / 4, AH-2 11 / 11, TA ve PB 27 / 27. P3
  sapması: düz `Error` adı da geçer (`hataOzeti` çoğu zaman bu adı yazar).
- **2026-12-17 — P3 KABUL (PB-3; işçinin koşusu, lider tam kapıda yeniden koşar).** Gerçek PostgreSQL ile 13 / 13; sayfa
  sayıları değişiklikten önce ve sonra aynı: öğrenci bilgi formu 2, acil durum formu 1, veli sözleşmesi 2, makbuz 1, kura
  raporu (300 sonuç) 8, devamsızlık yazısı 1.
- **2026-12-17 — P2 adım 2 – 3 KABUL.** AH-3 önce kırmızı (30 testin 3'ü düştü). Liderin koşusu: masaüstü 23 / 23, web
  168 / 168. Adım 4 – 5 (pencere testleri, belge) sürüyor.
- **2026-12-17 — P2 KABUL (geri gönderim 0).** AH-5 ve AH-6 ilk koşuda testin kendi hatasıyla düştü (süreç nesnesi uygulama
  kapandıktan sonra isteniyordu); beklenti değişmeden düzeltildi. "Kapat" ve pencerenin çarpısı çıkış 0.
- **2026-12-17 — Tam kapılar (lider, işçiler boştayken) yeşil:** web `tsc`, lint, build 0 hata; vitest 396 dosya / 7 262
  test · masaüstü typecheck, lint 0 hata; vitest 80 dosya / 1 300 test; e2e 171 / 171 (35,8 dk); duman `DUMAN_OK` ·
  `deno check` 15 program · satır atıf üç kip 0. Veritabanı ağacı değişmedi, pgTAP koşulmadı. Koşu sonunda sunucu ya da
  Electron süreci kalmadı.
- **2026-12-17 — Gerçek pencerede bakış (lider):**
  - Üç nedenin ekranı açık ve koyu temada çekildi; metinler A3 ile aynı, sayfa yenilenince ekran korunuyor, "Kapat" üçünde
    de çıkış 0.
  - Review Focus 3: hata ekranı açık ve küçültülmüşken ikinci örnek 0 ile çıktı, ikinci pencere açılmadı, pencere öne geldi.
  - Hata ekranından kaydedilen tanılama dosyası okundu: sürüm bilgileri ve beş günlük satırı; yol, kişi ya da okul bilgisi
    yok.
  - 300 sonuçlu kura raporu: 8 sayfa, sayfa sonunda yalnız kalan başlık ya da bölünen imza satırı yok.
- **Kapsam dışı bulgu:** hata ekranından kaydedilen tanılama dosyasının başlığı, disk şifrelemesi bilindiği hâlde
  "okunamadı" yazar (günlük satırında doğru durum vardır).
