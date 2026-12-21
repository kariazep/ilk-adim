# Koşu Y4-8 — Tek kabuk (yönetici görünümünün son hâli): paket kartı

> **Aşama planı:** `docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md` (ONAYLI 2026-11-17).
> **Düzen:** CLAUDE.md "Çalışma düzeni" — dört Opus 5.5 işçi oturumu (`start_session`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`), lider Fable 5.2 (`high`; `get_session` ile doğrulandı).
> **DURUM: ONAYLI 2026-11-23 — kullanıcı "Onaylıyorum" (dört paket, kabul ölçütleri, F1–F14 itirazsız).**
> **Ön karar kullanıcıdan alındı (2026-11-23):** öğretmen / muhasebe / veli hesaplarına ait menü, pano, "Yeni" menüsü
> ve zil dalları **"Y4-9'da kalksın"** — Y4-8 yalnız YÖNETİCİ (kurucu + yönetici) görünümünü son hâline getirir; öbür
> hesapların dalları ve "Hesaplar & Davetler" sayfası Y4-9'da ekranlarıyla birlikte silinir. Bu karar aşama planının
> Y4-8 satırını düzeltir (aşağıda F1).
> Taban: HEAD `d4aead2e` (çalışma ağacı temiz) · vitest 424 dosya / 7 934 test · pgTAP 120 / 5 515 · public işlev 211 ·
> e2e 33 spec dosyası.
> **Bu koşuda migration YOK, sunucu programı (EF) değişikliği YOK, yeni npm paketi YOK, silinen dosya YOK.**

**İş:** Yöneticinin gördüğü kabuk tasarım §5'teki son hâline gelir: 21 öğeli menü, 15 eylemli "Yeni" menüsü (ilk 8
görünür), 12 bloklu pano (kurucu ile yönetici aynı panoyu görür), tek kampüste gizlenen "Kampüsler" ayar sayfası,
"Personel ve Sınıf Özeti" / "Veli ve Aidat Takibi" raporları ve Y4-1 … Y4-7'de gelen işlevlerin yardım konuları.

## Kanıt (lider ölçtü, 2026-11-23; komutlar `apps/web` içinde)

| Bulgu | Kanıt |
|---|---|
| Yönetici menüsü 22 öğe (hedef 21) | `nav-items.ts` `YONETICI_KATEGORILER`: üst 2 + 7 + 6 + 2 + 2 + 3; fazla öğe `MESAJLAR_YONETICI` (`/messages`); `tests/nav-items-ozet.test.ts` `toBe(22)` |
| İletişim sırası tasarımla uyuşmuyor | bugün: Mesajlar, Günlük Akış, Duyurular, Görüşme Notları, Galeri, Takvim · tasarım §5: Duyurular · Günlük Akış · Görüşme Notları · Galeri · Takvim |
| Yönetici "Yeni" dizisi 8 eylem (hedef 15) | `hizli-eylemler-katalog.ts` `YONETICI_HIZLI_EYLEMLER`; öğretmen dizisindeki 5 eylem (Yoklama Al, Günlük Rapor, Günlük Akış, Fotoğraf Paylaş, İlaç Kaydı) ve muhasebedeki "Gelir Ekle" yöneticide yok; "Mazeret Kaydı Ekle" eylemi hiç yok (Y4-3 devri) |
| Mazeret ekranı adresle açılmıyor | `routes/attendance/excuses.tsx`: `pencereyiAc` yalnız düğmede; dosyada `useSearchParams` yok; ekran metni `ABSENCE` sözlüğünde `sayfa.ekle` = "Mazeret Kaydı Ekle" |
| Alt menü bileşeni yok | `components/ui/dropdown-menu.tsx` dışa aktarımları: `DropdownMenu`, `Trigger`, `Content`, `Item`, `Separator`, `Label` |
| Pano kurucu ile yöneticiyi ayırıyor | `routes/dashboard.tsx`: `role === 'owner'` → Kura Durumu şeridi + tıklanır sayaçlar; `role === 'admin'` → Bugünkü Görevler, Günün Akışı, Kura Hazırlığı, Servis; `grep -cE "role === '(owner\|admin)'" src/routes/dashboard.tsx` → 14 |
| Selamlama rol renkli | `ROL_BANNER_AILESI` (owner mor + gradyan, admin turuncu), `banner.aciklama.kurucu` / `.yonetici` iki ayrı metin |
| Kura iki ayrı kart | `kura-durumu-seridi.tsx` (başlık "Kura Durumu") + `kura-hazirlik-checklist.tsx` (başlık "Kura Hazırlığı") |
| Ölü sorgu | `KuraHazirlikChecklist` `havuzSayisi` özelliğini almıyor (`({ kura })`), ama pano `applicationPoolQuery` ile her yönetici açılışında havuz sayımı çekiyor |
| Kampüs seçici zaten şartlı | `topbar.tsx` `kampusVar = locations.length > 1` — bu koşuda iş yok |
| "Kampüsler" ayar sayfası her zaman listede | `ayar-rotalari.ts` `AYAR_ROTALARI` 9 kayıt; `erisebilirMi` yalnız izne bakar; listeleyenler: `ayar-gruplari.ts` `gorunurGruplar`, `ayar-dizini.ts` `aramaEslesenler`, `komut-kutusu-mantik.ts` `ayarSayfaOgeleri` (test: owner 9) |
| "Hesaplar & Davetler" bu koşuda kalkamaz | sayfayı kullanan e2e: `davet-giris`, `iletisim`, `disa-aktarim`, `komut-kutusu`, `muhasebe`, `operasyon`, `saglik-kayit`, `yardim-merkezi`, `ayarlar-yonlendirme` (9 spec) + `helpers/kurulum.ts`, `fikstur-deseni.ts` |
| Özet adları eski | `grep -rnE "Öğretmen Özeti\|Veli Özeti\|Öğretmen özeti\|Veli özeti" src tests e2e` → 34 satır (12 dosya; e2e'de 0) |
| Veli özetinde davet sayısı duruyor | `grep -rnE "davetBekleyen\|davetOkulGeneli" src tests` → 37 satır / 9 dosya; `fetchVeliOzetiKayit` `invitations` tablosunu sayıyor (rol matrisi V-43: "portal / davet sayıları KALKAR") |
| Yardım: yönetici kataloğu 42 konu | `grep -c "roller:" src/features/help/icerik/konular-yonetici.ts` → 42; `yonetici-mesajlar` konusu `/messages` adresine bağlı (menüden düşünce `yardim-icerik` "yol geçerliliği" bekçisi kırılır); ilaç kaydı ve Y4-5b çıktıları için yönetici konusu yok (Y4-5b F9 devri) |
| e2e'de kurucu panosu / menüsü iddiası az | `yeni-menusu.spec.ts` test 1 ("Yeni" 8 öğe); kurucu için "Kura Durumu", "Bugünkü Görevler", "Mesajlar" bağlantısı ölçen spec yok |
| Zil ve "Dikkat Gerektirenler" yönetici dalı zaten tek liste | `satir-katalogu.ts` owner / admin dalı 7 satır; `KURUCU_SATIRLARI` 7 satır + yıl devri — bu koşuda iş yok |

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Kapsam (kullanıcı ön kararı; aşama planı Y4-8 satırını düzeltir):** bu koşu yalnız kurucu + yönetici
  görünümünü değiştirir. Öğretmen / muhasebe / veli menü ağaçları, eylem dizileri, zil ve pano dalları,
  `muhasebeci-bloklari.tsx`, yardımın üç rol kataloğu ve `okul/hesaplar` sayfası Y4-9'a kalır. Ayarlar kataloğu bu
  yüzden 9 kayıtta kalır (8'e Y4-9'da iner).
- **F2 — Menü 21 öğe:** yönetici ağacından "Mesajlar" çıkar; İletişim sırası Duyurular · Günlük Akış · Görüşme
  Notları · Galeri · Takvim olur. `/messages` rotası ve sayfası Y4-9'a dek adresle açılır (menüde ve komut kutusunda
  görünmez).
- **F3 — "Yeni" 15 eylem, tasarım sırasıyla:** Öğrenci Ekle, Başvuru Ekle · Yoklama Al, Günlük Rapor, Günlük Akış,
  Fotoğraf Paylaş, İlaç Kaydı, Mazeret Kaydı Ekle, Görüşme Notu Ekle · Duyuru Ekle, Etkinlik Ekle · Fatura Üret, Gider
  Ekle, Gelir Ekle · Personel Ekle. Gruplar (yalnız ayraç için): `ogrenci` · `gunluk` (yeni) · `iletisim` · `muhasebe`
  · `personel`. Mevcut etiketler değişmez ("Günlük Rapor" etiketi ekran metniyle eşit kalır).
- **F4 — "İlk 8 görünür":** menü ilk 8 eylemi gösterir, altında ayraç + **"Daha fazla"** satırı durur. Satır seçilince
  menü KAPANMAZ, kalan 7 eylem aynı menüde açılır, "Daha fazla" satırı kaybolur ve odak açılan ilk eyleme geçer; menü
  kapanınca durum sıfırlanır. 8 ve altında eylemi olan hesapta satır hiç çıkmaz. Komut kutusu (Ctrl+K) 15 eylemin
  tamamını listeler (bugünkü "tam liste" kuralı). Yeni bileşen / paket yok.
- **F5 — "Mazeret Kaydı Ekle" eylemi:** hedef `/attendance/excuses?ekle=1`, izin `org.admin`; ekran parametreyi okuyup
  pencereyi açık başlatır ve adresten siler (Takvim / Aidatlar / Personel okuyucularının kalıbı).
- **F6 — Bilinen yan etki (öğretmen hesabı):** paylaşılan eylem nesneleri grup kazandığı için öğretmenin "Yeni"
  menüsünde "Duyuru Ekle"den önce bir ayraç çizgisi çıkar; öğe sayısı (6) ve sırası değişmez. Muhasebe menüsü değişmez.
- **F7 — Pano: kurucu = yönetici, 12 blok, tasarım sırasıyla:** (1) selamlama · (2) Dikkat Gerektirenler · (3) yoklama
  eylem kartı · (4) Bugünkü Görevler + Günün Akışı · (5) raporsuz sınıf uyarısı · (6) aidat kartları · (7) yoklama
  rozetleri + tıklanır sayaçlar · (8) kampüs kırılımı (şartlı) · (9) Kura · (10) Finans (katlanır) · (11) Servis
  Güzergahları · (12) Son Duyurular. Her blok `data-pano-blok="<kimlik>"` taşıyan, kutu üretmeyen (`contents`) bir
  sarmalayıcıdadır; kimlikler sırayla: `selamlama`, `dikkat`, `yoklama-karti`, `gorevler`, `raporsuz-sinif`, `aidat`,
  `sayaclar`, `kampus-kirilimi`, `kura`, `finans`, `servis`, `duyurular`. Sarmalayıcı bloğun rol / izin koşulu
  tutuyorsa çizilir (içerik boş dönebilir).
- **F8 — Selamlama nötr:** kurucu ve yönetici aynı görünümü alır — `natural` ailesi, gradyan yok, nötr tek simge,
  açıklama tek metin: **"Okulun bugünkü durumu ve bekleyen işler aşağıda."** `banner.aciklama.kurucu` anahtarı,
  `zenginGradyan` özelliği ve gradyan sınıfı kullanılmaz kalır → silinir. Öğretmen / muhasebe görünümü değişmez.
- **F9 — Tek "Kura" bloğu:** tek kart; başlık **"Kura"**, altında dönem + durum rozeti + sayaç / geri sayım + "Kuraya
  Git" + **"Hazırlık"** alt başlığıyla beş hazırlık maddesi + katlanır "Son başvurular". `KuraHazirlikChecklist` kart
  kabuğunu bırakır, liste gövdesi `KuraHazirlikMaddeleri` adıyla dışa aktarılır ve `KuraDurumuSeridi` içinde çizilir.
  Hiç çizilmeyen `havuzSayisi` özelliği ve panodaki `applicationPoolQuery` sorgusu kalkar.
- **F10 — "Kampüsler" tek kampüste listelenmez:** Ayarlar ana sayfası, sayfa şeridi, ayar içi arama ve komut kutusu
  sayfayı yalnız kampüs sayısı 1'den büyükken gösterir. Rota korunur (adresle açılır; guard eklenmez).
  `erisebilirMi` değişmez (rota kapısı ve yardım bekçisi onu kullanır).
- **F11 — Özet raporları:** adlar "Personel ve Sınıf Özeti" / "Veli ve Aidat Takibi" (sekmede "Personel ve sınıf
  özeti" / "Veli ve aidat takibi"); adresler (`/ozet/ogretmen`, `/ozet/veli`) ve sözlük anahtar adları değişmez. Veli
  raporundan davet sayısı ve "okul geneli" dipnotu kalkar (`invitations` sorgusu atılmaz); "Kayıtlı veli" kartı yalnız
  veli sayısını yazar. Açıklama: **"Cari dönemin KVKK onayı ve aidat durumu."** Dosya adları
  `personel-ve-sinif-ozeti` / `veli-ve-aidat-takibi`.
- **F12 — Yardım (yalnız yönetici kataloğu):** `yonetici-mesajlar` konusu silinir; iki özet konusu yeni adlarla
  yeniden yazılır (kimlikler `yonetici-personel-sinif-ozeti`, `yonetici-veli-aidat-takibi`); yedi yeni konu eklenir:
  `yonetici-ilac-kaydi` (`/health?sekme=ilac`), `yonetici-duyuru-metni-kopyalama` (`/announcements`),
  `yonetici-gunluk-akis-ciktisi` (`/daily-flow`), `yonetici-gunluk-rapor-ciktisi`, `yonetici-telefon-listesi`
  (`/classes`), `yonetici-bos-basvuru-formu` (`/lottery/applications`), `yonetici-galeri-klasore-kaydet` (`/gallery`).
  Yönetici konu sayısı 42 → 48. Öğretmen / muhasebe / veli katalogları ve sık sorulanlar değişmez (Y4-9).
- **F13 — Sıra:** P1 ile P2 koşut açılır. P3, P1 bitip lider `tsc` aldıktan SONRA açılır (yardım bekçisi menüyü ve
  sekme adlarını P1'in dosyalarından okur). P4, üçü bitip lider `db reset` + build aldıktan sonra açılır.
- **F14 — Kapsam dışı (dokunulmaz):** `sidebar.tsx` (rol rozeti Y4-9), `alt-gezinme.tsx`, `topbar.tsx`,
  `notification-bell.tsx`, `satir-katalogu.ts`, `dikkat-gerektirenler.tsx`, `muhasebeci-bloklari.tsx`,
  `sekme-katalogu.ts` (`GRUP_ROLLERI`), `nav-aktiflik.ts`, `routes/guards.tsx`, `routes/router.tsx`,
  `features/messages`, `routes/messages`, `routes/settings/okul/hesaplar.tsx`, yardımın öbür üç kataloğu, `packages/`,
  `supabase/`.

## Paketler arası arayüz (önceden sabit)

- **`components/layout/messages.ts` (P1 yazar; P3 ve P4 okur):** `NAV_METIN.sekme.ogretmenOzeti` = 'Personel ve sınıf
  özeti' · `NAV_METIN.sekme.veliOzeti` = 'Veli ve aidat takibi' · `NAV_METIN.oge.ogretmenOzeti` = 'Personel ve Sınıf
  Özeti' · `NAV_METIN.oge.veliOzeti` = 'Veli ve Aidat Takibi' · `LAYOUT_METIN.hizliEylem.mazeretKaydiEkle` = 'Mazeret
  Kaydı Ekle' · `LAYOUT_METIN.hizliEylem.dahaFazla` = 'Daha fazla'.
- **`hizli-eylemler-katalog.ts` (P1):** `HizliEylemGrubu = 'ogrenci' | 'gunluk' | 'iletisim' | 'muhasebe' | 'personel'`
  · `export const GORUNEN_EYLEM_SAYISI = 8` · `YONETICI_HIZLI_EYLEMLER` 15 öğe (F3 sırası). `hizliEylemleriSec` ve
  `hizliEylemleriSuz` imzaları değişmez.
- **`features/settings/ayar-rotalari.ts` (P1):** `AyarRotasi.cokKampus?: true` (yalnız `okul/kampusler` kaydında) ·
  `listelenirMi(r: Pick<AyarRotasi, 'izin' | 'cokKampus'>, can: IzinKontrol, kampusSayisi: number): boolean`
  (= `erisebilirMi` VE (`cokKampus` yok YA DA `kampusSayisi > 1`)).
  `gorunurGruplar(can, kampusSayisi)` · `aramaEslesenler(sorgu, izinKontrol, kampusSayisi)` ·
  `ayarSayfaOgeleri(can, kampusSayisi)` · `sayfaKaynagi(agac, rol, can, kampusSayisi)`. Kampüs sayısı çağıran
  bileşende `useLocations().locations.length`.
- **Pano (P2 üretir; P4 okur):** `data-pano-blok` kimlikleri (F7) · `KuraHazirlikMaddeleri({ kura }: { kura:
  LotteryRow })` · `KuraDurumuSeridi` özellikleri değişmez (`donem`, `kura`, `basvurular`).
- **Yardım (P3):** yeni / değişen konu kimlikleri F12'deki gibidir; `ekran.etiket` sekme kataloğu adını taşır
  ("Raporlar · Personel ve sınıf özeti", "Raporlar · Veli ve aidat takibi", "Sağlık" …).

## Paketler (dosyalar çakışmaz; yollar `apps/web/` altında, aksi yazılmadıkça)

### P1 — Menü, "Yeni", komut kutusu, Ayarlar listesi · efor `medium` · `frontend-design` devrede

**Değişir (tam liste):** `src/components/layout/nav-items.ts`, `src/components/layout/hizli-eylemler-katalog.ts`,
`src/components/layout/quick-actions.tsx`, `src/components/layout/messages.ts`,
`src/components/layout/komut-kutusu-mantik.ts`, `src/components/layout/komut-kutusu.tsx`,
`src/features/settings/ayar-rotalari.ts`, `src/features/settings/ayar-gruplari.ts`,
`src/features/settings/ayar-dizini.ts`, `src/features/settings/components/settings-shell.tsx`,
`src/routes/settings/index.tsx`, `src/routes/attendance/excuses.tsx`, `tests/nav-items-ozet.test.ts`,
`tests/components/hizli-eylemler-katalog.test.ts`, `tests/ui/kabuk-bildirim.test.tsx` (yalnız `QuickActions`
bölümü), `tests/components/komut-kutusu-mantik.test.ts`, `tests/components/komut-kutusu.test.tsx`,
`tests/components/sekme-katalogu.test.ts` (yalnız iki sekme adı), `tests/routes/messages.test.tsx` (yalnız menü
bağlantısı iddiası), `tests/features/ayar-gruplari.test.ts`, `tests/features/settings-shell.test.tsx`,
`tests/features/ayar-hub.test.tsx`, `tests/features/ayar-rotalari-bekci.test.ts` (yalnız sayım / liste iddiası
bozulursa), `tests/routes/attendance-excuses.test.tsx`

**Ek (kullanıcı onayı 2026-11-23, koşu içinde — P1 işçisinin sorusu):** Ayarlar kabuğu artık `useLocations` okuduğu
için sağlayıcısız çizen 11 test dosyası kırıldı (kart yazılırken ölçülmemişti — lider kusuru). Listeye YALNIZ
`use-locations` sahtesi için eklendi (iddia değişmez): `tests/routes/settings-privacy.test.tsx`,
`settings-profile.test.tsx`, `settings-members.test.tsx`, `settings-evrak.test.tsx`,
`settings-organization.test.tsx`, `settings-bulletins.test.tsx`, `settings-locations.test.tsx`,
`settings-kvkk-kart.test.tsx`, `settings-locations-kart.test.tsx`, `hesaplar-kart.test.tsx`,
`tests/components/page-container.test.tsx`. Ek kabul: bu 11 dosya `vitest run` ile 0 başarısız.

**Geri gönderim 1 (lider görsel turu, 2026-11-23):** "Daha fazla" satırı gerçek tarayıcıda menünün 24rem yükseklik
sınırının altında kalıyordu (kapalı durumda görünmüyor; açık durumda 15 eylemin 6'sı kaydırmanın altında). jsdom
yerleşimi ölçmediği için vitest yeşildi. Düzeltme `quick-actions.tsx` içinde (dosya listesi değişmedi); ölçüm lider
turunda: 1280×800 ve 375×812'de satır ve açık durumda 15 eylem menü kutusu içinde görünür.

**İş:** F2, F3, F4, F5, F6, F10 + "Paketler arası arayüz". `MESAJLAR_YONETICI` sabiti ve ona özgü yorumlar silinir
(`MessagesSquare` ithali veli öğesi için kalır). Öğretmen / muhasebe / veli ağaçları ve eylem dizileri DEĞİŞMEZ.
`messages.ts` içindeki sözlük değişikliklerini (arayüz bölümündeki altı değer) İLK iş olarak yap — P3 onları bekliyor.
"Daha fazla" satırı klavyeyle seçilebilir bir menü öğesidir (düğme değil); dokunma hedefi öbür öğelerle aynı.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata (hata P2'nin yarım işindeyse dokunma, raporla).
- `npx vitest run tests/nav-items-ozet.test.ts tests/components/hizli-eylemler-katalog.test.ts tests/ui/kabuk-bildirim.test.tsx tests/ui/topbar-yardim.test.tsx tests/components/komut-kutusu-mantik.test.ts tests/components/komut-kutusu.test.tsx tests/components/sekme-katalogu.test.ts tests/components/app-shell.test.tsx tests/routes/messages.test.tsx tests/features/ayar-gruplari.test.ts tests/features/settings-shell.test.tsx tests/features/ayar-hub.test.tsx tests/features/ayar-rotalari-bekci.test.ts tests/routes/attendance-excuses.test.tsx tests/h1-parite-guard.test.ts tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts`
  → 0 başarısız. Yeni / güncel testler (önce KIRMIZI görülür): yönetici ağacı 21 öğe (taban 22), İletişim sırası F2
  ile birebir, ağaçta `/messages` yok · öğretmen 14 / muhasebe 5 / veli 13 öğe DEĞİŞMEDİ · `YONETICI_HIZLI_EYLEMLER`
  15 öğe ve F3 sırasıyla birebir (taban 8) · öğretmen dizisi 6, muhasebe 3 öğe ve sıraları değişmedi · kurucuda "Yeni"
  açılınca 8 eylem + "Daha fazla"; seçince menü açık kalır, 15 eylem görünür, "Daha fazla" yok, odak 9. eylemde;
  kapatıp açınca yine 8 · öğretmende "Daha fazla" yok · `/attendance/excuses?ekle=1` pencereyi açık başlatır ve
  parametreyi siler · `gorunurGruplar(kurucu, 1)` Kampüsler'i içermez, `(kurucu, 2)` içerir ·
  `ayarSayfaOgeleri(kurucu, 1)` 8, `(kurucu, 2)` 9 öğe (taban 9) · `aramaEslesenler` tek kampüste Kampüsler
  sayfasının ayarlarını döndürmez · komut kutusunda kurucu için 15 hızlı eylem.
- `grep -c "MESAJLAR_YONETICI" src/components/layout/nav-items.ts` → 0 (taban 3) ·
  `grep -rnE "Öğretmen Özeti|Veli Özeti|Öğretmen özeti|Veli özeti" src/components tests/components tests/nav-items-ozet.test.ts`
  → 0 satır.
- `npx eslint src/components/layout src/features/settings src/routes/settings src/routes/attendance` → 0 hata.

### P2 — Pano · efor `medium` · `frontend-design` devrede

**Değişir (tam liste):** `src/routes/dashboard.tsx`, `src/features/dashboard/components/rol-banner.tsx`,
`src/features/dashboard/components/kura-durumu-seridi.tsx`,
`src/features/dashboard/components/kura-hazirlik-checklist.tsx`, `src/features/dashboard/messages.ts`,
`tests/routes/dashboard.test.tsx`

**İş:** F7, F8, F9. `dashboard.tsx` içindeki her `role === 'owner'` ve `role === 'admin'` koşulu `isOwnerOrAdmin`
olur (sorguların `enabled` koşulları dahil: son başvurular, servis güzergahları, güzergah sayımları). Öğretmen,
muhasebe ve veli dalları ile `DashboardIskeleti` DEĞİŞMEZ; `HizliBaglantilar` yerinde kalır. Bloklayan sorgu kümesi
(istatistik + duyuru) değişmez. Yeni metinler `DASHBOARD_METIN` içinde; kullanılmaz kalan anahtarlar silinir.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata (hata P1'in yarım işindeyse dokunma, raporla).
- `npx vitest run tests/routes/dashboard.test.tsx tests/features/dashboard tests/features/gorevler-checklist.test.tsx tests/features/dikkat-href-senkron.test.tsx tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts`
  → 0 başarısız. Yeni / güncel testler (önce KIRMIZI görülür): dolu fikstürde (çok kampüs + "Tüm kampüsler", kura var,
  bekleyen sayaçlar > 0, raporsuz sınıf > 0, güzergah var) KURUCU için `[data-pano-blok]` kimlik sırası F7'deki 12
  kimlikle birebir · aynı fikstürde YÖNETİCİ için aynı 12 kimlik · kurucuda "Bugünkü Görevler", "Günün Akışı",
  "Servis Güzergahları" görünür · yöneticide üç sayaç bağlantıdır (`/children`, `/classes`, `/staff`) ve "Son
  başvuruları göster" vardır · sayfada "Kura" başlığı tam 1 tanedir, "Kura Durumu" ve "Kura Hazırlığı" kart başlığı
  yoktur, "Hazırlık" alt başlığı altında 5 madde vardır · kurucu ve yönetici selamlama açıklaması F8 metnidir ·
  kura havuz sayımı sorgusu çağrılmaz. Rapor: öğretmen / muhasebe `describe` bloklarında değişen iddia sayısı (beklenen
  0; değiştiyse hangisi ve neden).
- `grep -cE "role === '(owner|admin)'" src/routes/dashboard.tsx` → 2 satır (`isOwnerOrAdmin` tanımı +
  `DikkatGerektirenler`e geçen rol daraltması; taban 14) ·
  `grep -rnE "zenginGradyan|applicationPoolQuery|havuzSayisi" src` → 0 satır (taban 8).
- `npx eslint src/routes/dashboard.tsx src/features/dashboard` → 0 hata.

### P3 — Özet raporları + yardım konuları · efor `medium` · `frontend-design` devrede · P1'den SONRA açılır

**Değişir (tam liste):** `src/features/summaries/messages.ts`, `src/features/summaries/api.ts`,
`src/features/summaries/hesaplar.ts`, `src/features/summaries/disa-aktarim.ts`,
`src/features/summaries/components/veli-ozet-bloklari.tsx`, `src/routes/ozet/ogretmen.tsx`,
`src/routes/ozet/veli.tsx`, `src/features/help/icerik/konular-yonetici.ts`, `tests/routes/ozet-ogretmen.test.tsx`,
`tests/routes/ozet-veli.test.tsx`, `tests/features/summaries-api.test.ts`, `tests/features/summaries-hesaplar.test.ts`,
`tests/features/summaries-disa-aktarim.test.ts`, `tests/features/yardim-icerik.test.ts` (yalnız sayım / liste iddiası
bozulursa), `tests/routes/help.test.tsx` (yalnız sayım / liste iddiası bozulursa)

**Ek (kullanıcı onayı 2026-11-23, koşu içinde — lider tam vitest bulgusu, P3'e geri gönderim 1):**
`tests/features/sayfa-aciklama-uzunlugu.test.ts` veli raporunun eski açıklamasını birebir bekliyordu (kart yazılırken
ölçülmemişti — lider kusuru). Listeye YALNIZ `summaries.veli.aciklama` kaydının `beklenen` değeri için eklendi.

**İş:** F11, F12. Yeni yardım konuları yazılmadan önce ilgili ekran ve sözlük okunur: her adım ekrandaki gerçek
düğme / sekme adını AYNEN taşır (bekçi `etiketler`i bir `messages.ts` dosyasında arar), hitap ikinci çoğul şahıstır,
adım sayısı 1–6, özet ≤ 160 karakter. `ekran.yol` adımların başladığı menü ekranıdır; `yonetici-gunluk-rapor-ciktisi`
için hedef ekranı çıktı düğmesinin bulunduğu sayfaya giden menü öğesinden seç ve raporda bildir. Konular dosyada kendi
grubunun içinde, menü sırasına uygun yere girer. Öbür üç katalog dosyasına ve `sss.ts`e dokunulmaz.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata.
- `npx vitest run tests/routes/ozet-ogretmen.test.tsx tests/routes/ozet-veli.test.tsx tests/features/summaries-api.test.ts tests/features/summaries-hesaplar.test.ts tests/features/summaries-disa-aktarim.test.ts tests/features/summaries tests/features/yardim-icerik.test.ts tests/features/help-api.test.ts tests/routes/help.test.tsx tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts`
  → 0 başarısız. Yeni / güncel testler (önce KIRMIZI görülür): iki sayfa başlığı ve dışa aktarma belge / dosya adları
  F11 ile birebir · veli raporu `invitations` tablosunu sorgulamaz · "Kayıtlı veli" kartı yalnız veli sayısını yazar,
  sayfada "davet" sözcüğü geçmez · dışa aktarılan veli dosyasında davet satırı yoktur.
- `grep -c "roller:" src/features/help/icerik/konular-yonetici.ts` → 48 (taban 42) ·
  `grep -c "/messages" src/features/help/icerik/konular-yonetici.ts` → 0 (taban 1) ·
  `grep -rnE "davetBekleyen|davetOkulGeneli" src tests` → 0 satır (taban 37) ·
  `grep -rnE "Öğretmen Özeti|Veli Özeti|Öğretmen özeti|Veli özeti|ogretmen-ozeti|veli-ozeti" src tests` → 0 satır.
- `npx eslint src/features/summaries src/routes/ozet src/features/help` → 0 hata.
- Rapor: yedi yeni konunun her biri için "adım → ekrandaki karşılığı (dosya + sözlük anahtarı)" çizelgesi.

### P4 — e2e + mimari belge · efor `medium` · e2e komutlarının TEK sahibi · P1–P3'ten SONRA açılır

**Yeni:** `e2e/tek-kabuk.spec.ts`
**Değişir:** `e2e/yeni-menusu.spec.ts` (yalnız kurucu testi), depo kökünde `teknik-mimari.md` (§13 ve §19 HARİÇ),
`docs/route-redirects.md` (yalnız iki özet adı)

**İş:** Yeni spec (yeni okul + kurucu girişi; yazma eylemi yok): kenar çubuğunda 21 menü bağlantısı, "Mesajlar" yok,
İletişim sırası F2 · Raporlar'da sekme adları "Personel ve sınıf özeti" / "Veli ve aidat takibi" ve iki sayfanın
başlığı · Ayarlar ana sayfasında "Kampüsler" yok (yeni okul tek kampüslüdür), `/settings/okul/kampusler` adresle
açılır · panoda `[data-pano-blok="selamlama"]`, `"yoklama-karti"`, `"sayaclar"`, `"finans"`, `"duyurular"` görünür ve
bu sırayla dizilir. `yeni-menusu` kurucu testi: açılışta 8 eylem + "Daha fazla"; seçince 15 eylem; "Mazeret Kaydı
Ekle" seçilince `/attendance/excuses` açılır, pencere görünür, adres `?ekle` taşımaz. Muhasebe ve veli testleri
DEĞİŞMEZ. `teknik-mimari.md`: menü (21 öğe, İletişim sırası), "Yeni" menüsü (15 eylem, ilk 8), pano (12 blok, tek
Kura bloğu, nötr selamlama), Ayarlar (Kampüsler şartlı listelenir), özet raporlarının adları ve dosya adları (dışa
aktarma çizelgesi dahil), Veli raporundan davet sayısının kalkması. Çıplak `page.getByText` yok; `../src/` altından
`zod`a uzanan değer ithali yok.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata ·
  `npx vitest run tests/e2e-import-zinciri-bekcisi.test.ts tests/e2e-fikstur-deseni.test.ts tests/satir-atif-bekcisi.test.ts`
  → 0 başarısız.
- Lider `db reset` + build yaptıktan sonra:
  `npx playwright test --config=e2e/playwright.config.ts tek-kabuk yeni-menusu komut-kutusu yardim-merkezi mazeret-kaydi ayarlar-yonlendirme analitik muhasebe`
  → 0 failed (rapor: spec başına test sayısı eski → yeni).
- `grep -nE "Öğretmen Özeti|Veli Özeti|Öğretmen özeti|Veli özeti" teknik-mimari.md docs/route-redirects.md` → en çok
  1 satır: okundu göstergelerinin kalktığını anlatan Y4-5a tarihçe cümlesi (taban 6 satır; hiçbiri §19'da değil) ·
  `node .claude/araclar/tablo-tara.js teknik-mimari.md` çıkış 0.

## Her işçi için ortak kurallar (brief'e birebir girer)

- "Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın." Yalnız kendi paketinin dosyalarına dokun;
  başka dosya gerekiyorsa ya da kart belirsizse DUR ve lidere sor.
- Depo dosyaları yalnız Edit aracıyla (önce Read); yeni dosya Write ile. Bu koşuda dosya silme YOK. Kabul komutunda adı
  geçen (ya da komuttaki dizinde koşan) bir test dosyasında yalnız sayım / liste iddiası güncellenecekse lidere bildirip
  güncelleyebilirsin; başka her dosya için DUR ve sor.
- Commit, dal, push, `npm install`, `npm run build`, veritabanı komutu YOK. e2e yalnız P4. `tsc --noEmit` başka paketin
  yarım işinden hata verirse o dosyaya dokunma, raporla.
- Arayüz metni i18n anahtarıyla; tasarım token'ları; ham `<button>` / `<input>` yok; `dark:` yok; yoruma ve test
  başlığına satır numarası yazılmaz; istenmemiş özellik / soyutlama / komşu kod "iyileştirmesi" yok. Kendi
  değişikliğinin kullanılmaz bıraktığı import / değişken / metin anahtarı silinir. F14'te sayılanlara DOKUNULMAZ;
  öğretmen / muhasebe / veli hesaplarının gördüğü hiçbir şey F6 dışında değişmez.
- Gizli değer (şifre, anahtar, jeton) hiçbir çıktıya yazılmaz; `.env` dosyaları okunmaz. Rapor: değişen + yeni dosyaların
  tam listesi + her kabul ölçütü için komut ve çıktı özeti + "Kapsam dışı bulgular".

## Review Focus (lider kabulde ayrıca bakar)

1. **Öbür hesaplar değişmesin (kullanıcı ön kararı):** öğretmen 14 / muhasebe 5 / veli 13 menü öğesi, 6 / 3 / 0 eylem,
   pano testlerinde öğretmen ve muhasebe blokları değişmeden yeşil; e2e `muhasebe`, `saglik-kayit`, `operasyon`,
   `veli-portal` yeşil; lider üç hesapla giriş turu.
2. **"Daha fazla" klavyeyle kullanılabilsin:** ok tuşlarıyla satıra gelinir, Enter açar, odak kaybolmaz, Escape menüyü
   kapatır, yeniden açılışta 8 → vitest + liderin klavye turu (375 ve 1280 px; menü ekrandan taşmaz, kayar).
3. **Kampüsler tutarlı gizlensin:** dört listede (ana sayfa, şerit, ayar içi arama, komut kutusu) birlikte gizli /
   birlikte görünür; kampüs listesi yüklenirken sayfa görünüp kaybolmaz; iki kampüste görünür (tohum okulu tek
   kampüslüdür — lider turda `/settings/okul/kampusler` adresinden ikinci kampüsü ekler, tur sonunda `db reset`).
4. **Kurucu panosu yeni sorgularla bozulmasın:** servis ve son başvuru sorguları hata verirse yalnız o blok boş kalır;
   bloklayan sorgular aynı (sorgu bütçesi testi); boş okulda (kura yok, güzergah yok) sarmalayıcılar boşluk üretmez.
5. **Yardım konuları gerçek ekranı anlatsın:** bekçi yalnız sözcüğün bir sözlükte geçtiğini ölçer → lider yedi konunun
   adımlarını tarayıcıda tek tek izler.

## Lider kabulü (işçi raporuna dayanılmaz)

- [x] `git status --short` ↔ dört paket listesi (fazla / eksik dosya 0; silinen dosya 0)
- [x] `tsc --noEmit` · tam `npx vitest run` · `npm run lint` · `npm run build` + `check:bundle` + `check:headers`
- [x] `git diff --stat -- supabase packages` → boş · `package.json` / `package-lock.json` değişmedi
- [x] Sayımlar: menü 21 · eylem 15 (görünen 8) · pano 12 blok · ayar listesi tek kampüste 8, iki kampüste 9 ·
      yönetici yardım konusu 48
- [x] `db reset` + P4 e2e + lider ayrıca: `tek-kabuk`, `yeni-menusu`, `komut-kutusu`, `yardim-merkezi`, `muhasebe`,
      `saglik-kayit`, `operasyon`, `veli-portal`, `temel-akis`, `gorusme-notlari`, `mazeret-kaydi`
- [x] Görsel tur (açık + koyu; YALNIZ kurucu — tohumda yönetici [`admin`] hesabı yok, yönetici görünümü vitest'te
      ölçülü): menü, "Yeni" (8 → 15), pano (tek kampüste 11, turda eklenen ikinci kampüsle 12 blok), Ayarlar ana
      sayfası, iki özet raporu, yardım konu başlıkları; öğretmen / muhasebe / veli giriş turu. ÖLÇÜLMEYEN: Kura kartı
      (tohumda bu dönem için kura yok), dışa aktarma dosya adı (vitest'te ölçülü), üç yardım konusunun veri gerektiren
      düğmeleri (kayıtlı duyuru, kayıtlı bülten, galeri sınıf seçimi)
- [x] `ui:tara` yönetici + öğretmen (375 / 1280) temiz
- [x] 5 satırlık özet → kullanıcı onayı (2026-11-23: "Commit") → tek commit:
      `feat(yerel): yönetici kabuğu son hâlinde — 21 öğeli menü, 15 eylemli "Yeni", 12 bloklu pano, özet adları (Y4-8)`

> **Koşu kaydı Y4-8 (2026-11-23) — dört paket, üç tur (P1 ‖ P2 → P3 → P4); geri gönderim 2 (P3: tek satır test metni;
> P1: "Daha fazla" satırının görünürlüğü); işçi sorusu 1 (P1: liste dışı 11 test dosyası).**
> **Kapsam:** yeni 2 (`e2e/tek-kabuk.spec.ts` + lider: bu kart), değişen 58 (57 kod / test / belge + lider: aşama planı
> düzeltme notu); silinen 0; fazla / eksik 0. `supabase`, `packages`, `package.json`, `package-lock.json` farkı boş.
> İzinli ama dokunulmayan: `ayar-rotalari-bekci.test.ts`, `yardim-icerik.test.ts`, `help.test.tsx`. Toplam fark
> (izlenen 58 dosya): 1 560 satır girdi, 578 çıktı. Karışık satır sonu yok.
> **Koşu içi dosya listesi ekleri (ikisi de kullanıcı onayıyla, ikisi de kart kusuru):** (1) P1'e 11 test dosyası —
> Ayarlar kabuğu `useLocations` okuyunca sağlayıcısız çizen testler kırıldı; yalnız 18'er satır sahte eklendi, silinen
> satır 0. (2) P3'e `sayfa-aciklama-uzunlugu.test.ts` — veli raporu açıklamasını birebir bekliyordu; 1 satır.
> **Lider ölçümleri (işçi raporuna dayanılmadı; birleşik ağaçta, geri gönderimlerden sonra):** `tsc --noEmit` 0 hata ·
> `npm run lint` çıkış 0 · tam vitest 424 dosya / 7 967 test (taban 424 / 7 934) · build + `check:bundle` 254,43 KB
> (bütçe 296) + `check:headers` · `db reset` çıkış 0 · e2e (on bir spec) 27 / 27, düzeltmeden sonra yeni derlemeyle
> `tek-kabuk` + `yeni-menusu` + `komut-kutusu` 7 / 7 · e2e spec dosyası 33 → 34 · kart sayımları: eski özet adı 0,
> davet izi 0, `MESAJLAR_YONETICI` 0, pano rol eşitliği 2 satır, gradyan / havuz izi 0, yönetici yardım konusu 48 ·
> `ui:tara` yönetici + öğretmen × 375 / 1280, 63 rota: yatay taşma 0, h1≠1 0, kırpılan eylem 0; başlık atlaması 7
> (hepsi eski yapı, Y4-7 ile aynı liste; bu koşunun ekranlarında 0) · `satir-atif-tara --belgeler` işaretsiz 0 ·
> `tablo-tara teknik-mimari.md` çıkış 0.
> **Görsel tur (geçici betik, üretim derlemesi; konsol / sayfa / REST hatası 0):** menü 21 öğe, İletişim sırası F2 ·
> "Yeni": 8 eylem + "Daha fazla", End tuşu satıra gider, Enter açar, 15 eylem, odak "Görüşme Notu Ekle", yeniden
> açılışta yine 9 öğe · Ayarlar ana sayfası tek kampüste 8 satır (Kampüsler yok); turda ikinci kampüs eklenince 9 satır,
> komut kutusunda "Ayarlar · Kampüsler", panoda `kampus-kirilimi` bloğu · pano blok sırası F7 · özet sayfalarında
> "davet" yok, sekme adları yeni · yardımda dokuz konu başlığı yerinde, Mesajlar konusu yok · öğretmen 14 menü /
> 6 eylem + tek ayraç (F6), muhasebe 5 / 3 / ayraç 0, veli `/portal/parent` 13 öğe (Review Focus 1).
> **Geri gönderim 1 (P1) ölçümü:** düzeltmeden önce 1280×800'de "Daha fazla" satırı menü kutusunun altındaydı;
> düzeltmeden sonra 1280×800 ve 375×812'de kapalı durumda 9, açık durumda 15 öğenin tamamı kutu içinde, kaydırma
> yok; 1280×600'de menü ekrandan taşmıyor, kendi içinde kayıyor, odaklanan öğe görünür.
> **İşçilerin karttaki boşlukta verdiği kararlar (itiraz edilebilir):** P1 — simgeler `CalendarOff` (mazeret),
> `ChevronDown` ("Daha fazla"); yetkisizde `?ekle=1` pencere açmaz ama parametre silinir; kampüs listesi yüklenirken
> Kampüsler gizli kalır. P2 — selamlama simgesi `School`; kullanılmaz kalan mor / turuncu banner aileleri silindi;
> "Hazırlık" bölümü `section` + `h3`; raporsuz sınıf sarmalayıcısı her zaman çizilir. P3 — günlük rapor çıktısı konusu
> "Öğrenciler" ekranına bağlı; telefon listesi konusunda "düğme yalnız kurucu hesabında görünür" adımı; yeni konular
> ilgili ana konunun arkasında. P4 — özet sayfaları adres + `aria-current` ile ölçülür; pano blokları DOM varlığıyla.
> **İşçi kural ihlali (kendi bildirdi):** P1 soruyu ölçerken iki ürün dosyasını kısa süre `sed` ile değiştirdi, geri
> alıp Edit ile yazdı. Fark temiz — geri gönderilmedi; sonraki brief'lere yasak açıkça yazıldı.
> **Lider kusurları:** (1) kart, `useLocations` okuyacak Ayarlar kabuğunu sağlayıcısız çizen testleri ölçmedi (11
> dosya); (2) kart, değiştirdiği metni birebir sabitleyen testi aramadı (`sayfa-aciklama-uzunlugu`); (3) F4 "ilk 8 +
> Daha fazla" kararı mevcut 24rem menü tavanına karşı ölçülmedi — kusur ancak görsel turda çıktı; (4) P4 `start_session`
> çağrısı işçi bildirimiyle tetiklenen turda reddedildi, öneri kartına düştü ve kullanıcı tıklaması gerekti.
> **Kapsam dışı bulgular (düzeltilmedi):** (1) kenar çubuğu 800–900 px yükseklikte 21 öğeyi kaydırmadan göstermiyor
> (900 px'te 61 px taşma; 800 px'te ilk 9 öğe görünür) — `sidebar.tsx` F14; (2) `teknik-mimari.md` yardım bilgi tabanı
> paragrafı bayat yol (`supabase/functions/help-center/icerik/`) ve bayat konu sayıları taşıyor; (3)
> `SUMMARIES_METIN.ogretmen.baslik` / `veli.baslik` hiçbir ekranda çizilmiyor, `hesaplaKayitOzeti` yalnız testlerde;
> (4) `rol-banner.tsx` içinde gradyanla birlikte işlevi biten `relative overflow-hidden` sınıfları; (5) pano 1280 px'te
> 3 389 px yüksekliğinde (en uzun sayfa); "Dikkat Gerektirenler" ile "Bugünkü Görevler" aynı sayaçları iki kez
> gösteriyor (tasarım §5 ikisini de istiyor); (6) tam vitest yük altında `satir-atif-bekcisi`nde 10 sn zaman aşımına
> düşebiliyor (iki koşuda görüldü, tek başına ve boş makinede yeşil).
> **Dersler:** (1) bir bileşene yeni kanca eklenecekse kart, o bileşeni sağlayıcısız çizen testleri `grep` ile sayar;
> (2) kart bir metni değiştiriyorsa eski metin `tests` altında aranır; (3) "ilk N görünür" gibi yerleşim kararları
> mevcut yükseklik / taşma sınırına karşı tarayıcıda ölçülür — jsdom yerleşimi ölçmez, kabul ölçütüne tarayıcı ölçümü
> yazılır; (4) Playwright e2e koşusu `test-results/` dizinini siler — geçici betik oraya e2e'den SONRA yazılır;
> (5) işçi bildirimiyle tetiklenen turda `start_session` reddedilebilir — sıralı paketlerin hepsi için öneri kartı
> baştan açılır ya da kullanıcıdan "sıradakini başlat" iletisi istenir; (6) tam vitest, işçiler ve e2e koşarken
> alınmaz (zaman aşımı gürültüsü).

## Sonraki kartlara devirler

- Öğretmen / muhasebe / veli menü ağaçları, eylem dizileri, zil ve pano dalları, `muhasebeci-bloklari.tsx`,
  `GRUP_ROLLERI`, `navAgaciSec` / `rolDizisi` dalları, yardımın üç rol kataloğu + `roller` alanı, `okul/hesaplar`
  (Ayarlar 9 → 8), `/messages` rotası → Y4-9 (aşama planı Y4-9 satırı bu kartla genişler; kartında yeniden ölçülür).
- Sınıf detayı boş seçenek metninin iki durumu ayırması (Y4-7 devri) → Y9.
- Kenar çubuğunun 900 px yükseklikte kaydırması (Y4-2 bulgusu) → bu koşunun görsel turunda yeniden ölçülür.

## Onay

- [x] Ön karar (öbür hesapların dalları Y4-9'da) — 2026-11-23
- [x] Paket kartı (dört paket, kabul ölçütleri, F1–F14) — 2026-11-23 "Onaylıyorum"
