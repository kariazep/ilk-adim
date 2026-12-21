# Y4-11a — "Kilitli" çeşidi, bayat yorum süpürmesi, rol kalıntı bekçisi (paket kartı)

> **DURUM: KAPANDI 2026-11-30** (onay: kullanıcı "Onaylıyorum", K-Y4-11 bölme dahil; iki dalga koştu; lider kabulü ve
> koşu kaydı aşağıda; commit onayı "Evet, commit at").
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; her paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> Aşama planı: `docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md` (Y4-11 satırı, K-Y4-6, K-Y4-9).
> Tasarım: `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` (§3 "4 durum" kararı, K-YW-48).

**Hedef:** Y4'ün kod tarafı kapanır: "yetkisiz" durum bileşeni "kilitli" çeşidini kazanır; Y4-1 … Y4-10'da silinen
dosya, ekran ve veritabanı nesnelerini hâlâ varmış gibi anlatan yorumlar düzelir; kalan birkaç ölü kod ve iki bayat
arayüz metni temizlenir; silinenlerin koda geri sızmasını kalıcı ölçen bir bekçi testi eklenir.

**Yaklaşım:** İki dalga. Dalga 1'de üç paket birlikte koşar (P1 bileşen + showcase ‖ P2 kaynak tarafı ‖ P3 test tarafı;
dosyalar çakışmaz). Dalga 2'de P4 bekçiyi temizlenmiş kodun üstüne yazar ve mutasyonla kanıtlar. Yorum süpürmesi yeni
lider aracıyla ölçülür (`.claude/araclar/yorum-kalinti-tara.js`): silinen adı anan yorum ya düzeltilir ya da tarihçe
işareti taşır.

**Taban:** HEAD `81e9e6a0` (`dev`, origin'in 16 commit önünde; ağaçta yalnız bu kart ve yeni lider aracı). vitest
398 dosya / 7 352 test · pgTAP 118 dosya / 5 300 iddia · e2e 31 spec / 60 test · build 249,57 KB · sunucu programı 16 ·
`UnauthorizedState` tüketen kaynak dosya 50. Yeni npm paketi YOK. Veritabanı şeması DEĞİŞMEZ (migration yok).

## Karar noktası (kullanıcı kararı ister)

- **K-Y4-11 — Y4-11 ikiye bölünür (önerilen).** Aşama planındaki Y4-11 satırı dört iş sayıyor; ölçümde beş paket çıktı
  (bileşen · kaynak süpürmesi · test süpürmesi · bekçi · belgeler). Kural en fazla dört paket. **Y4-11a** (bu kart):
  bileşen, süpürme, bekçi. **Y4-11b** (sonraki kart): `teknik-mimari.md` §5 / §11, README'ler, "hazırlayan" envanteri
  (K-Y4-9) ve Y4 kapanışı (CLAUDE.md "4 durum" kuralı, `dev`'e toplu push onayı). Toplam koşu 14 → 15. Belgeler kodun
  son hâlini anlatacağı için sonra yazılması doğru sıradır.

## Kanıt (lider ölçtü, 2026-11-30)

| Olgu | Ölçüm |
|---|---|
| "Yetkisiz" bileşeni | `components/ui/unauthorized-state.tsx` — `EmptyState` + kilit simgesi; çeşidi yok; kendi testi yok. Tüketen 50 kaynak dosya; showcase `routes/dev/showcase/group3-section.tsx` (2 örnek) |
| Silinen adları anan yorumlar | `node .claude/araclar/yorum-kalinti-tara.js --ozet` → toplam 236 eşleşme, tarihçe işaretli 117, **işaretsiz 119 satır / 83 dosya**. Kapsam başına işaretsiz: `apps/web/src` 63 (47 dosya) · `apps/web/tests` 17 (15) · `apps/web/e2e` 9 (6) · `packages/shared/src` 14 (4) · `supabase/functions` 4 (3) · `supabase/tests` 11 (7) · `supabase/seed.sql` 1 |
| En çok anılan silinmiş adlar | Öğretmen Odası dosyaları 22 · veli portalı 16 · `RequireStaff` 13 · rol rozeti 10 · silinen e2e dosyaları 8 · veliye özgü işlevler 8 · Hesaplar sayfası 7 |
| Rol adlı yaşayan klasör | `features/teacher-portal/` — 3 dosya: `components/galeri-sekmesi.tsx`, `components/medya-yukleme-karti.tsx`, `messages.ts` (70 satır; anahtarlar `gunlukAkisSayfasi`, `galeriSayfasi`, `yetkisiz`, `galeri`). İthal eden: `routes/daily-flow/index.tsx`, `routes/gallery/index.tsx`, 4 test dosyası |
| Kodda kalan bayat girdiler | `tests/h1-parite-guard.test.ts` listesinde silinmiş `routes/portal/parent/bugun.tsx` · `tests/features/help-api.test.ts` fikstüründe `/portal/parent/mesajlar` · dört `tests/routes/settings-*.test.tsx` dosyasında sahte `/settings/okul/hesaplar` rotası · `scripts/ui-tarama.mjs` ve `scripts/buton-tarama.mjs` yönetici rota listesinde `/messages` (ve `/portal/parent`) · `tests/kontrast.test.ts`te "RoleBadge" başlıklı blok · showcase'te "Davetler" örnek başlığı ve "Muhasebe rol rozeti (role-badge.tsx)" metni |
| Tüketicisi olmayan kod | `components/layout/messages.ts` `oge.ilacTakibi`, `oge.gelisim` (kaynakta tüketici 0) · `features/bulletins/api.ts` `fetchBulletins`, `fetchBulletinDetail`, `fetchParentBulletinDetail` ve `features/media/api.ts` `MEDIA_MAX_BYTES` (yalnız kendi testleri tüketiyor) |
| Bayat arayüz metni (2) | `features/bulletins/messages.ts` `ogrenciNotuAciklamasi`: "…yalnızca kendi velisinin göreceği bir not…" · `features/children/messages.ts` veli notu açıklaması: "…portal erişimi olan tüm velileri tarafından görülebilir." |
| Renk token'ları | `accent-purple / orange / blue / pink` aileleri rozet dışında 9–11 kaynak dosyada kullanılıyor — KALIR (F6) |
| Kodda meşru kalan eski adlar | yönlendirme tablosu (`routes/router.tsx`) ve yönlendirme testleri (`eski-yol-yonlendirme`, `yonlendirme`, `nav-items-ozet`, e2e `ayarlar-yonlendirme`, `ogretmen-odasi-yonlendirme`); yokluk iddiaları (`tests/ui/sidebar.test.tsx`, pgTAP `128`, `146`, `83`); tarihsel tablo listesi (`data-export-paketler.test.ts`) — bekçinin izin listesi adayları |

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — "Kilitli" çeşidi dar tutulur (K-Y4-6):** `UnauthorizedState` isteğe bağlı `tur` özelliği kazanır
  (`'yetkisiz'` varsayılan — 50 tüketici değişmez; `'kilitli'`). `'kilitli'` çeşidinde simge ve ton farklıdır, başlık ve
  açıklama verilmezse ortak metinden gelir. Sağlık ekranlarına BAĞLANMAZ: kilidin koşulu (disk şifrelemesi denetimi) ve
  kapsadığı ekran listesi Y6'da gelir; bugün hiç doğru olmayan bir koşul yazmak ölü kod olurdu. Showcase'e örneği
  eklenir, bileşen kendi testini kazanır.
- **F2 — Kilitli metni (arayüz metni — onayına sunulur):** başlık "Bu bölüm kilitli" · açıklama "Sağlık bilgilerini
  açmak için bu bilgisayarda disk şifrelemesi açık olmalı." (`components/ui/messages.ts`; Y6'da açma rehberi bağlantısı
  eklenince yeniden bakılır.)
- **F3 — `features/teacher-portal` klasörü dağıtılır (Y4-6 devri):** iki bileşen `features/media/components/` altına
  taşınır (`git mv`); metinler anlamına göre bölünür — `galeri` ve `galeriSayfasi` `features/media/messages.ts`e,
  `gunlukAkisSayfasi` `features/bulletins/messages.ts`e, `yetkisiz` iki sayfanın kendi metin nesnesine. Metin DEĞERLERİ
  birebir aynı kalır; `features/teacher-portal/messages.ts` silinir. Test klasörü `tests/features/teacher-portal/` →
  `tests/features/media/`. Davranış değişmez (yeniden düzenleme: testler önce de sonra da yeşil).
- **F4 — Tüketicisi olmayan kod silinir (silme onayı bu kartla alınır):** iki menü etiketi (`oge.ilacTakibi`,
  `oge.gelisim`); `fetchBulletins`, `fetchBulletinDetail`, `fetchParentBulletinDetail`, `MEDIA_MAX_BYTES` ve yalnız
  onları sınayan test blokları. Silmeden önce işçi tüketiciyi yeniden ölçer; kaynakta tüketici çıkarsa DURUR.
- **F5 — İki arayüz metni (onayına sunulur):** günlük akış öğrenci notu → "Bu öğrenciye özel bir not
  ekleyebilirsiniz." · veli kaydındaki not açıklaması → "Bu not yalnızca okul kayıtlarında görünür."
- **F6 — Renk token'ları ve kontrast iddiaları kalır:** dört vurgu ailesi başka bileşenlerde kullanılıyor. `app.css`e
  ve kontrast oranı iddialarına dokunulmaz; yalnız rozeti anan başlık ve yorumlar düzelir.
- **F7 — Yorum kuralı (iki yol, işaret oyunu yok):** silinen bir adı anan yorum (a) yanlış bir şey anlatıyorsa
  DÜZELTİLİR — yaşayan karşılığı yazılır ya da cümle çıkarılır; (b) doğru bir tarihçeyse aynı yorumda "kalktı /
  kaldırıldı / silindi (Y4-N)" işareti taşır. Yalnız aracı susturmak için işaret sözcüğü eklenmez; lider örnekleyerek
  okur. Yoruma satır numarası yazılmaz. Kod satırı, iddia ve davranış bu kuralla DEĞİŞMEZ.
- **F8 — Bekçi kapsamı:** bekçi yalnız SİLİNENLERİ ölçer (Y4-1 … Y4-10). Y5'e bırakılan yaşayan rol kodu (`can()`
  dalları, `usePermission`, rol sabitleri, politikalar, `invitations`) bekçiye YAZILMAZ. Yorumlar muaftır (Y2 / Y3
  bekçisi kalıbı). `supabase/migrations` taranmaz.
- **F9 — Dokunulmayanlar:** `supabase/functions/_shared/hukuki-surum.ts` (iki test tüketiyor — Y5); hukuki metinler
  (K-YW-53); giriş ekranı marka panelindeki veli cümlesi (Y7); yaşayan sekiz işlevin gövdesindeki yorumlar (migration
  gerekir — sonraki yeniden yazımda); belgeler (`teknik-mimari.md`, README'ler — Y4-11b).
- **F10 — Liste dışı test dosyası (ÖNCEDEN ONAYLI istisna; onay bu kartla alınır):** bir paket, KENDİ değiştirdiği /
  taşıdığı / sildiği şeyi sınayan, listede olmayan bir test dosyasıyla (`apps/web/tests/**`, `apps/web/e2e/**`,
  `supabase/tests/**`) karşılaşırsa durmaz — yalnız o iddiayı / ithal yolunu uyarlar, raporda dosyayı ve gerekçeyi
  yazar. Sayım / liste iddiası için CLAUDE.md sayım istisnası geçerlidir. Liste dışı KAYNAK dosyası için: DUR ve sor.

> **Koşu içi not 1 (2026-11-30, lider kararı — F3'ün içinde; liste ve ölçüt değişmedi):** `BULTEN_METIN` üst düzeyde
> farklı metinli bir `yetkisiz` taşıyor (bülten sekmesi kullanıyor). Taşınan `yetkisiz` sayfa nesnelerinin içine girer:
> `BULTEN_METIN.gunlukAkisSayfasi.yetkisiz` ve `MEDIA_METIN.galeriSayfasi.yetkisiz`. Değeri ("Bu ekran öğretmen ve
> yöneticilere açıktır.") bayat ama bu koşuda değişmez → Y5 (sayfa içi yetkisiz dalları).

> **Dalga 1 lider ölçümü (2026-11-30; işçi raporundan bağımsız):** `tsc` 0 hata · tam vitest **399 dosya / 7 355 test**
> (398 / 7 352 + P1'in 6 testi − F4'ün 3 testi) · lint temiz · build 249,60 KB · `check:headers` geçti · `deno check`
> 16 program 0 hata · `test db` 118 / 5 300 PASS · `db reset` → e2e 31 spec **60 / 60** · `ui:tara` 50 rota (51 → 50:
> `/messages` çıktı), taşma 0, h1≠1 0, başlık atlaması 4 (eski dört rota). Tarayıcı: showcase "kilitli" örneği açık +
> koyu temada okunuyor; Günlük Akış (yeni öğrenci notu metni) ve Galeri açılıyor, konsol hatası yok. Görülmeyen: veli
> kaydı formundaki yeni not açıklaması (metin farkta doğrulandı). Yorum dışı satırı değişen dosyalar yalnız F3 – F5,
> bayat girdi, P1 ve dört sayım testi (F10: `abonelik-kalinti-bekcisi`, `sentry-import-bekcisi`, `yardim-icerik`
> 567 → 566; `design-guard` 41 → 40). SQL, ortak paket ve sunucu programlarında yorum dışı fark 0. Lider yorum
> düzeltmelerinden ~20 değişikliği okudu: yaşayan karşılık yazılmış ya da cümle çıkmış (işaret oyunu yok).
> **LİDER KUSURU 1 — araç gevşekti:** `yorum-kalinti-tara.js` "yok", "yerine", "yönlendirir" gibi sözcükleri tarihçe
> işareti saydı ve ±3 satır pencereye baktı; bayat yorumların bir kısmını "işaretli" gösterdi (P2 ve P3 bildirdi).
> Araç `--siki` kipini kazandı (dar işaret listesi, ±1 satır, silinen test dosyası adları): dalga 1 sonrası
> **işaretsiz 32 satır / 28 dosya**; 12'si listede olmayan kaynak dosya. İkinci tur kullanıcı onayına sunuldu.
> **İşçi kural sapması (kendi bildirdi):** P3 izinli olmayan bir salt okunur `psql … select` koştu; çıktıyı atmış,
> sonucu kullanmamış — veri değişmedi. **İzlenecek:** P2'nin tam koşusunda bir kez kırmızı görülen
> `use-devir.test.tsx` lider koşusunda geçti (nedeni kanıtlanmadı).

> **Koşu içi düzeltme 2 (2026-11-30; kullanıcı onayı: "Devam, ikinci turla").** Dalga 2 = P4 (bekçi) ‖ ikinci süpürme
> turu (P2 ve P3'e geri gönderim 1; ölçüt `--siki` kipi). Sıkı kip tabanı: **işaretsiz 30 satır / 26 dosya**.
> **P2 listesine 12 kaynak dosya eklendi (hepsinde YALNIZ yorum):** `components/layout/sidebar.tsx`,
> `features/children/components/health-card.tsx`, `features/dashboard/components/rol-banner.tsx`,
> `features/health/api.ts`, `features/medication/api.ts`, `features/privacy/components/sistemdeki-verilerim.tsx`,
> `features/settings/ayar-rotalari.ts`, `hooks/use-bekleyen-sayaclar.ts`, `routes/calendar/index.tsx`,
> `routes/classes/detail.tsx`, `routes/settings/index.tsx`, `routes/transport/index.tsx` (+ listedeki
> `packages/shared/src/audit-actions.ts`te kalan bir satır ve P2'nin `tests/features/media-api.test.ts` yorumu).
> **P3:** test / e2e / pgTAP tarafındaki kalan satırlar F10 ile (`tests/routes/classes-list`, `eski-yol-yonlendirme`,
> `settings-privacy`, `tests/setup.ts`, `tests/shared/absence`, `tests/ui/layout`, `tests/routes/health`, e2e
> `analitik`, `global-setup`, `ogretmen-odasi-yonlendirme`, `veri-disa-aktarma`, pgTAP `101`, `128`, `28`, `71`) +
> `scripts/buton-tarama.mjs` rota listesine `/meeting-notes` (dalga 1'de `/messages` çıkınca tarama dışı kalmıştı).
> `supabase/functions/_shared/hukuki-surum.ts` satırı F9 gereği KALIR (ölçütte hariç).

## Silme ve taşıma listesi (birebir)

- Silinir (1): `apps/web/src/features/teacher-portal/messages.ts` (içeriği F3 ile iki modüle taşındıktan sonra).
- Taşınır (3, `git mv`): `features/teacher-portal/components/galeri-sekmesi.tsx` ve `medya-yukleme-karti.tsx` →
  `features/media/components/`; `tests/features/teacher-portal/galeri-klasore-kaydet.test.tsx` → `tests/features/media/`.
- Kod bloğu silinir (F4): iki etiket, üç işlev, bir sabit ve onların test blokları.
- Yeni dosya (2): `apps/web/tests/ui/unauthorized-state.test.tsx` (P1), `apps/web/tests/rol-kalinti-bekcisi.test.ts` (P4).
  Lider aracı (liderin dosyası, commit'e girer): `.claude/araclar/yorum-kalinti-tara.js`.

## Paketler arası arayüz (önceden sabit)

- **Dalga 1:** P1 ‖ P2 ‖ P3 birlikte. **Dalga 2:** P4, dalga 1 lider kabulünden SONRA (yeni oturum yalnız kullanıcının
  iletisiyle başlayan turda açılabildiği için lider ara özetten sonra "devam" bekler).
- Showcase dosyaları (`routes/dev/showcase/**`) yalnız P1'indir. `apps/web/src` altındaki öbür dosyalar,
  `packages/**`, `supabase/functions/**` yalnız P2'nin. `apps/web/tests/**`, `apps/web/e2e/**`, `apps/web/scripts/**`,
  `supabase/tests/**`, `supabase/seed.sql` yalnız P3'ün — İSTİSNA: P2'nin taşıdığı / sildiği kodu sınayan altı test
  dosyası P2'nindir (P2 listesinde adıyla yazılı); P1'in yeni testi P1'indir.
- **Taşıma sözleşmesi (P2 üretir, P3 beklemez):** bileşen adları (`GaleriSekmesi`, `MedyaYuklemeKarti`) ve metin
  değerleri değişmez; yalnız dosya yolu ve metin nesnesinin adı değişir. P3 bu adlara dokunmaz.
- `tsc --noEmit` başka paketin yarım işinden hata verirse o dosyaya dokunulmaz, raporlanır (P2 taşıma yaparken beklenir).

## Paketler

### P1 — "Kilitli" çeşidi + showcase · efor `medium` · `frontend-design` devrede

**Dosyalar:** `apps/web/src/components/ui/unauthorized-state.tsx`, `apps/web/src/components/ui/messages.ts`,
`apps/web/src/routes/dev/showcase/group3-section.tsx`, `apps/web/src/routes/dev/showcase/tokens-section.tsx` (yalnız
rol rozetini anan metin ve yorum), `apps/web/src/routes/dev/showcase/group2-section.tsx` (yalnız "teacher-portal"
anan başlık), `apps/web/src/routes/dev/showcase/katlanir-bolum-section.tsx` (yalnız "Davetler" örnek başlığı ve özeti),
yeni `apps/web/tests/ui/unauthorized-state.test.tsx`.

**İş:** F1, F2, F6. Önce test yazılır ve KIRMIZI görülür: `tur` verilmeyince bugünkü çıktı (kilit simgesi, verilen
başlık / açıklama); `tur="kilitli"` iken başlık ve açıklama verilmezse F2 metinleri, simge sarmalayıcısı uyarı tonunda;
`tur="kilitli"` iken verilen başlık / açıklama ortak metni ezer. Bileşen `forwardRef` ve tek kaynaklı simge ilkesini
korur; ham renk / rastgele ölçü yok; `dark:` öneki yok. Showcase'e "kilitli" örneği eklenir (iki temada okunur).

**Kabul ölçütü (`apps/web` içinde):**
- `npx vitest run tests/ui/unauthorized-state.test.tsx tests/design-guard.test.ts tests/token-showcase-paritesi.test.ts`
  → 0 başarısız (rapor: kırmızı kanıtı — bileşen değişmeden önce yeni testin çıktısı).
- `npx tsc --noEmit` → P1 dosyalarında 0 hata.
- `npx eslint src/components/ui src/routes/dev/showcase tests/ui/unauthorized-state.test.tsx` → 0 hata.
- `grep -rnE "role-badge|RoleBadge|teacher-portal|Davetler" src/routes/dev/showcase` → 0 satır.
- `grep -c "UnauthorizedState" src/routes/health/index.tsx` → 2 (sağlık ekranı DEĞİŞMEDİ).

### P2 — Kaynak tarafı: yorum süpürmesi + klasör dağıtımı + ölü kod + iki metin · efor `high`

**Dosyalar (yorum süpürmesi — araç çıktısı, 2026-11-30):** `apps/web/src` altında: `components/ui/badge.tsx`,
`components/ui/consent-badge.tsx`, `components/ui/sekme-cubugu.tsx`, `features/announcements/api.ts`,
`features/announcements/components/sekme-cubugu.tsx`, `features/audit/etiketler.ts`, `features/calendar/api.ts`,
`features/children/components/kisiler-bolumu.tsx`, `features/children/messages.ts`, `features/contacts/messages.ts`,
`features/dashboard/components/gorevler-checklist.tsx`, `features/data-export/use-personel-paketi.ts`,
`features/distribution/components/sinif-karti.tsx`, `features/documents/components/uretilen-belgeler.tsx`,
`features/fees/api.ts`, `features/fees/messages.ts`, `features/finance/api.ts`, `features/guardians/api.ts`,
`features/health/messages.ts`, `features/legal/components/hukuk-onay-kutulari.tsx`,
`features/lottery/components/lottery-form-dialog.tsx`, `features/media/api.ts`, `features/media/messages.ts`,
`features/official-letter/components/resmi-yazi-modal.tsx`, `features/privacy/api.ts`,
`features/privacy/components/hukuki-metin-modal.tsx`, `features/privacy/messages.ts`, `features/privacy/reveal-api.ts`,
`features/reminders/components/hatirlatma-taslak.tsx`, `features/settings/components/settings-shell.tsx`,
`features/shared/edge-error.ts`, `features/staff-members/components/personel-listesi.tsx`,
`features/teacher-portal/**` (3 dosya — F3), `features/transport/components/servis-sekme-cubugu.tsx`,
`lib/oto-taslak.ts`, `routes/announcements/index.tsx`, `routes/children/detail.tsx`, `routes/classes/index.tsx`,
`routes/documents/index.tsx`, `routes/guards.tsx`, `routes/health/index.tsx` (yalnız yorum), `routes/leave/index.tsx`,
`routes/lottery/applications.tsx`, `routes/settings/okul/kampusler.tsx`, `routes/staff/index.tsx` ·
`packages/shared/src/`: `audit-actions.ts`, `contacts.ts`, `medication.ts`, `permissions.ts` (yalnız yorum) ·
`supabase/functions/`: `manage-attendance-alerts/render-sablon.ts`, `manage-child-documents/index.ts`,
`manage-media/index.ts` (üçünde de yalnız yorum).

**Dosyalar (F3 – F5):** `apps/web/src/features/media/components/` (taşınan iki bileşen),
`apps/web/src/features/bulletins/messages.ts`, `apps/web/src/features/bulletins/api.ts`,
`apps/web/src/routes/daily-flow/index.tsx`, `apps/web/src/routes/gallery/index.tsx`,
`apps/web/src/features/medication/messages.ts` ve `apps/web/src/features/documents/components/evrak-yukleme-widget.tsx`
(yalnız klasör adını anan yorum), `apps/web/src/components/layout/messages.ts` · testler (altısı da P2'nin):
`tests/routes/daily-flow.test.tsx`, `tests/routes/gallery.test.tsx`, `tests/features/media/galeri-klasore-kaydet.test.tsx`
(taşınan), `tests/features/sayfa-aciklama-uzunlugu.test.ts`, `tests/features/bulletins-api.test.ts`,
`tests/features/media-api.test.ts`.

**İş:** F3, F4, F5, F7, F9. Sıra: (1) taban — aşağıdaki hedefli vitest YEŞİL görülür; (2) F3 taşıma → aynı testler
yeşil; (3) F4 silme (önce tüketici ölçümü); (4) F5 metinleri; (5) yorum süpürmesi (F7). Kod sorusunda önce
`graphify query`.

**Kabul ölçütü (depo kökünde, aksi yazılmadıkça):**
- `node .claude/araclar/yorum-kalinti-tara.js --kapsam apps/web/src --liste | grep -v "routes/dev/showcase"` → 0 satır;
  `--kapsam packages/shared/src` ve `--kapsam supabase/functions` → çıkış 0 (`isaretsiz 0`).
- `ls apps/web/src/features/teacher-portal` → yok ·
  `grep -rnE "features/teacher-portal|TEACHER_PORTAL_METIN" apps/web/src apps/web/tests apps/web/e2e` → 0 satır.
- `grep -rnE "ilacTakibi|fetchBulletins\b|fetchBulletinDetail\b|fetchParentBulletinDetail|MEDIA_MAX_BYTES|kendi velisinin göreceği|portal erişimi olan" apps/web/src apps/web/tests`
  → 0 satır.
- `apps/web` içinde `npx tsc --noEmit` → 0 hata (P1 / P3 dosyasından gelen hata raporlanır, dokunulmaz).
- `apps/web` içinde `npx vitest run tests/routes/daily-flow.test.tsx tests/routes/gallery.test.tsx tests/features/media tests/features/sayfa-aciklama-uzunlugu.test.ts tests/features/bulletins-api.test.ts tests/features/media-api.test.ts tests/nav-items-ozet.test.ts tests/shared`
  → 0 başarısız (rapor: taşımadan ÖNCE ve SONRA sonuç; silinen test sayısı ve gerekçe).
- `apps/web` içinde `npx eslint src ../../packages/shared` → 0 hata.
- Depo kökünde `npx -y deno@2.9.6 check supabase/functions/manage-media/index.ts supabase/functions/manage-child-documents/index.ts supabase/functions/manage-attendance-alerts/index.ts`
  → 0 hata.
- `git diff --stat HEAD -- packages/shared/src supabase/functions` çıktısındaki her değişiklik yorum satırıdır (rapor:
  `git diff HEAD -- packages/shared/src supabase/functions | grep -E "^[+-][^+-]" | grep -vE "^[+-]\s*(//|\*|/\*)"` → 0 satır).

### P3 — Test tarafı: yorum süpürmesi + bayat fikstürler + tarama betikleri · efor `medium`

**Dosyalar (yorum süpürmesi):** `apps/web/tests/`: `dekont-bucket-guard.test.ts`, `features/distribution-api.test.ts`,
`features/guardians/use-veliler.test.tsx`, `features/health-api.test.ts`, `features/kart-basligi-paritesi.test.ts`,
`kontrast.test.ts`, `routes/announcements-index.test.tsx`, `routes/attendance-index.test.tsx`,
`routes/attendance-mazeret.test.tsx`, `routes/children-kisiler.test.tsx`, `routes/fees-plans.test.tsx`,
`routes/settings-organization.test.tsx`, `routes/transport-soforler.test.tsx`, `shared/permissions.test.ts` ·
`apps/web/e2e/`: `aidat-kalemler.spec.ts`, `helpers/fikstur-deseni.ts`, `helpers/kurulum.ts`, `kura-kabul.spec.ts`,
`node-globals.d.ts`, `playwright.config.ts` · `supabase/tests/database/`: `101_g45_uyum.sql`, `103_g45_faz3.sql`,
`130_g88_taslak_paylasim_devir_borc.sql`, `29_events.sql`, `37_staff_members.sql`, `83_g30_dekont.sql`,
`86_g34_roller.sql` · `supabase/seed.sql` (hepsinde yalnız yorum).

**Dosyalar (bayat girdiler):** `apps/web/tests/h1-parite-guard.test.ts` (silinmiş dosya girdisi),
`apps/web/tests/features/help-api.test.ts` (fikstürdeki eski adres yaşayan bir adresle değişir; iddia aynı kalır),
`apps/web/tests/routes/settings-bulletins.test.tsx`, `settings-locations.test.tsx`, `settings-organization.test.tsx`,
`settings-profile.test.tsx` (sahte `/settings/okul/hesaplar` rotası — tüketen iddia yoksa çıkar, varsa yaşayan bir ayar
adresine döner), `apps/web/tests/features/fees-api.test.ts` (test başlığındaki rol listesi),
`apps/web/tests/kontrast.test.ts` ("RoleBadge" başlığı ve yorumu → vurgu ailesi çiftleri; ORAN İDDİALARI DEĞİŞMEZ — F6),
`apps/web/e2e/yardim-merkezi.spec.ts` (başlık yorumu), `apps/web/scripts/ui-tarama.mjs` ve
`apps/web/scripts/buton-tarama.mjs` (yönetici rota listesinden yönlendirmeye dönen `/messages` ve `/portal/parent`
çıkar; rol açıklaması yorumu güncellenir).

**İş:** F6, F7. Hiçbir iddianın ölçtüğü şey zayıflamaz: fikstür / başlık değişir, beklenen değerler aynı kalır. Test
başlığına satır numarası yazılmaz. Veritabanı komutu yalnız `npx -y supabase@2.122.0 test db` (koşu sonunda bir kez;
`db reset` YOK — SQL değişiklikleri yalnız yorum).

**Kabul ölçütü (depo kökünde, aksi yazılmadıkça):**
- `node .claude/araclar/yorum-kalinti-tara.js --kapsam apps/web/tests --liste | grep -vE "sayfa-aciklama-uzunlugu|tests/features/(teacher-portal|media)/"`
  → 0 satır · `--kapsam apps/web/e2e`, `--kapsam supabase/tests`, `--kapsam supabase/seed.sql` → çıkış 0.
- `grep -rnE "portal/parent/bugun|/portal/parent/mesajlar|RoleBadge" apps/web/tests` → 0 satır ·
  `grep -rn "settings/okul/hesaplar" apps/web/tests/routes/settings-*.test.tsx` → 0 satır ·
  `grep -nE "'/messages'|/portal/parent" apps/web/scripts/ui-tarama.mjs apps/web/scripts/buton-tarama.mjs` → 0 satır.
- `apps/web` içinde `npx vitest run tests/h1-parite-guard.test.ts tests/kontrast.test.ts tests/features/help-api.test.ts tests/features/fees-api.test.ts tests/routes/settings-bulletins.test.tsx tests/routes/settings-locations.test.tsx tests/routes/settings-organization.test.tsx tests/routes/settings-profile.test.tsx tests/satir-atif-bekcisi.test.ts tests/e2e-import-zinciri-bekcisi.test.ts tests/e2e-fikstur-deseni.test.ts`
  → 0 başarısız; test sayısı taban ile aynı (rapor: önce / sonra).
- `apps/web` içinde `npx tsc --noEmit` → P3 dosyalarında 0 hata · `npx eslint tests e2e` → 0 hata ·
  `node --check scripts/ui-tarama.mjs` ve `node --check scripts/buton-tarama.mjs` → çıkış 0.
- `npx -y supabase@2.122.0 test db` → `Result: PASS`, **118 dosya / 5 300 iddia** (sayı DEĞİŞMEZ).
- `git diff HEAD -- supabase/tests supabase/seed.sql | grep -E "^[+-][^+-]" | grep -vE "^[+-]\s*--"` → 0 satır
  (SQL'de yalnız yorum değişti).

### P4 — Rol kalıntı bekçisi (dalga 2) · efor `high`

**Dosyalar:** yeni `apps/web/tests/rol-kalinti-bekcisi.test.ts`. `apps/web/tests/kalinti-tarama.ts` DEĞİŞMEZ (ortak
yardımcı; değişiklik gerekiyorsa DUR ve sor).

**İş:** F8. Kalıp `tests/platform-kimlik-kalinti-bekcisi.test.ts` ile aynıdır (kapsam globları, `DESENLER` + örnek,
öz-testler, gerekçeli izin listesi, bayat izin kırmızı, kendi dosyasını dışlama). Kapsama `apps/web/scripts/*.mjs`
eklenir. Desenler (sözleşme — her biri gerçekçi bir kod örneğiyle; yaşayan adı yakalayan desen daraltılır):
rota kapıları (`RequireStaff`, `RequireNotAccounting`) · rol rozeti (`RoleBadge`, `role-badge`) · portal adresleri ve
klasörleri (`portal/parent`, `portal/teacher`, `parent-portal`, `teacher-portal`) · mesaj ekranı
(`features/messages`, `routes/messages`) · giriş rol kartları (`giris-rolleri`, `useGirisRolKontrolu`) · davet
(`accept-invite`, `inviteAcceptSchema`, `staffInviteSchema`, `STAFF_ROLES`, `InvitePage`, `invitations-step`,
`canInvite`) · Hesaplar sayfası (`okul/hesaplar`, `settings/members`) · `manage-staff` · menü ağaçları
(`OGRETMEN_KATEGORILER`, `MUHASEBE_KATEGORILER`, `VELI_OGELERI`, `isAccounting`, `muhasebeci-bloklari`) · düşen
tablolar (`message_threads`, `development_reports`, `announcement_reads`, `bulletin_reads`) · düşen işlevler (Y4-10'un on
ikisi + `resolve_payment_receipt`, `analytics_communication`, `analytics_announcements`, `share_distribution`,
`get_shared_distributions`, `import_teachers_to_staff`) · izin anahtarı `messages.center` · sayaç anahtarları
(`okunmamis_mesaj`, `okunmamis_bulten`, `bekleyen_onay`). `messages` tablosu tek başına desen OLMAZ (yaşayan
`messages.ts` dosyalarıyla çakışır). İzin listesi yalnız şunlar içindir: yönlendirme tablosu ve yönlendirme testleri,
sökümün yokluğunu iddia eden olumsuz testler, tarihsel sabitler; her girdi gerekçelidir ve en az bir gerçek eşleşme
taşır. İzin listesine girmeyen ihlal çıkarsa işçi dosyayı DÜZELTMEZ — lidere listeler.

**Kabul ölçütü (`apps/web` içinde):**
- `npx vitest run tests/rol-kalinti-bekcisi.test.ts tests/platform-kimlik-kalinti-bekcisi.test.ts tests/abonelik-kalinti-bekcisi.test.ts`
  → 0 başarısız.
- Mutasyon kanıtı (rapora komut + çıktı; depo dosyası kalıcı DEĞİŞMEZ): `src` altındaki bir dosyaya Edit ile geçici
  `export const x = 'portal/parent';` satırı eklenir → bekçi KIRMIZI ve hata iletisi dosya + satırı gösterir → satır
  Edit ile geri alınır → bekçi yeşil; `git status --short` yalnız yeni test dosyasını gösterir. Aynı kanıt bir izin
  girdisi için: izinli dosyanın adı listeden geçici çıkarılınca kırmızı.
- Öz-testler: her desen kendi örneğini yakalar · yorumdaki ad yakalanmaz · en az 10 yaşayan ad yakalanmaz
  (`messages.ts`, `staff-members`, `fetchMembers`, `member.invite`, `invitations`, `guardian_meeting_notes`,
  `get_pending_counts`, `submit_payment_receipt`, `accounting_children_list`, `daily-flow`).
- `npx tsc --noEmit` → 0 hata · `npx eslint tests/rol-kalinti-bekcisi.test.ts` → 0 hata.
- Rapor: desen sayısı, izin listesi (yol + gerekçe + eşleşme sayısı), kapsam başına dosya sayısı ve taban.

## Her işçi için ortak kurallar (brief'e birebir girer)

- "Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın." Yalnız kendi paketinin dosyalarına dokun;
  F10 dışında başka dosya gerekiyorsa ya da kart belirsizse DUR ve lidere sor.
- Depo dosyaları yalnız Edit aracıyla (önce Read) — `sed` / betik YOK; yeni dosya Write ile; taşıma `git mv`, silme
  `git rm` ile ve yalnız kartın silme / taşıma listesindekiler için.
- Commit, dal, push, `git stash`, `git checkout --`, `git restore`, `npm install`, `npm run build`, e2e,
  `db reset`, `graphify update`, alt ajan / iş akışı / yeni oturum YOK. Veritabanı komutu yalnız P3'te ve yalnız `test db`.
- Kod sorusunda önce `graphify query "<soru>"` (depo kökünde; SQL grafikte yok — onlar için `grep`).
- Yoruma ve test başlığına satır numarası yazılmaz. İstenmemiş özellik / soyutlama / komşu kod "iyileştirmesi" yok;
  süpürme paketlerinde kod satırı ve iddia DEĞİŞMEZ (F7). F9'da sayılanlara DOKUNULMAZ.
- Gizli değer (şifre, anahtar, jeton) hiçbir çıktıya yazılmaz — seed'deki demo parolaları dahil; `.env` okunmaz.
- Rapor: değişen / taşınan / silinen / yeni dosyalar (tam liste) · her kabul ölçütü için komut + çıktı özeti · F10 ile
  dokunulan liste dışı test dosyaları · kararlar ve varsayımlar · "Kapsam dışı bulgular".

## Review Focus (lider kabulde ayrıca bakar)

1. **Süpürme kodu bozmasın:** yorum paketi kod satırına dokunmasın → P2 / P3'ün "yalnız yorum" fark ölçütleri; lider
   `git diff` ile kod satırı değişen dosyaları tek tek okur (yalnız F3 – F5 ve bayat girdi dosyaları olmalı).
2. **İşaret oyunu:** yanlış bir yorum, yalnız araç sussun diye "kalktı" sözcüğü almasın → lider düzeltilen yorumlardan en
   az 20'sini okur; yaşayan karşılığı yazılmış ya da cümle çıkmış olmalı.
3. **Taşıma davranışı değiştirmesin:** Günlük Akış ve Galeri sayfaları aynı metin ve bileşenle açılsın → hedefli vitest
   önce / sonra + lider tarayıcı turu (iki sayfa) + `daily-flow` / `gallery` içeren e2e.
4. **Zayıflayan test:** bayat fikstür düzeltilirken iddia gevşemesin → vitest test sayısı taban ile aynı (P2'nin F4
   silmeleri hariç, sayısı raporda); `kontrast.test.ts` oranları değişmez.
5. **Kör bekçi:** bekçi hiçbir şeyi yakalamadan geçmesin → mutasyon kanıtı (iki yön) + kapsam tabanları + öz-testler;
   izin listesi kısa ve gerekçeli (lider her girdiyi dosyada doğrular).

## Lider kabulü (işçi raporuna dayanılmaz)

- [x] Dalga 1: `git status --short` ↔ üç paket listesi (taşınan 3, silinen 1, yeni 1; F10 dosyaları raporla birebir)
- [x] `node .claude/araclar/yorum-kalinti-tara.js --ozet` → `isaretsiz` 0 · Review Focus 1 ve 2 okuması
- [x] `tsc --noEmit` · tam `npx vitest run` · `npm run lint` · `npm run build` + `check:bundle` + `check:headers`
- [x] `npx -y deno@2.9.6 check` 16 program · `test db` (118 / 5 300) · `db reset` → tam e2e (31 spec)
- [x] Tarayıcı turu: showcase "kilitli" örneği (açık + koyu tema), Günlük Akış, Galeri (veli notu metni ekranda
      görülmedi — farkta doğrulandı)
- [x] `npm run ui:tara -- --rol=yonetici --w=375,1280` (rota listesi değişti) → taşma 0
- [x] Ara özet → kullanıcı "devam" → Dalga 2: P4 açılır → bekçi + mutasyon kanıtı (lider mutasyonu kendisi yineler)
- [x] `git diff --stat -- apps/web/package.json apps/web/package-lock.json .github supabase/migrations` → boş
- [x] Depo kökünde `graphify update .` · 5 satırlık özet → kullanıcı onayı → tek commit:
      `refactor(yerel): "kilitli" durum çeşidi, bayat yorum süpürmesi ve rol kalıntı bekçisi (Y4-11a)`

## Koşu kaydı (2026-11-30)

**Kadro:** lider Fable 5.2 (`high`) · P1 Opus 5.5 (`medium`) · P2 (`high`) · P3 (`medium`) · P4 (`high`). Dalga 1:
P1 ‖ P2 ‖ P3. Dalga 2: P4 ‖ P2 ve P3'ün ikinci süpürme turu (geri gönderim: P1 0 · P2 1 · P3 1 · P4 0 — ikisi de lider
aracının kusurundan). İşçilerin lidere sorusu: 1 (P2, `yetkisiz` anahtarının yeri — koşu içi not 1).

**Son hâl, lider ölçümü (işçi raporundan bağımsız):**

| Ölçüt | Sonuç |
|---|---|
| `tsc --noEmit` | 0 hata |
| Tam `vitest run` | **400 dosya / 7 375 test**, 0 başarısız (taban 398 / 7 352: + P1 6 test, − F4 3 test, + bekçi 20 test) |
| `npm run lint` · `npm run build` + `check:bundle` + `check:headers` | temiz · 249,60 KB (bütçe 296 KB) · geçti |
| `deno check` (16 program) | 0 hata |
| `db reset` → `test db` | `Result: PASS`, 118 dosya / 5 300 iddia (sayı değişmedi) |
| `db reset` → tam e2e | 31 spec, **60 / 60** (dalga 1 sonunda ve son hâlde iki kez) |
| `ui:tara` (yönetici, 375 + 1280) | 50 rota, taşma 0, h1≠1 0, başlık atlaması 4 (eski dört rota) — dalga 1 sonunda |
| `yorum-kalinti-tara.js --siki --ozet` | işaretsiz **1** (F9 gereği kalan `_shared/hukuki-surum.ts` yorumu); taban 119 (gevşek kip) / dalga 1 sonrası 30 (sıkı kip) |
| Rol kalıntı bekçisi | 54 desen, 11 izin girdisi (58 eşleşme), 20 test, kapsamda kalıntı 0. **Mutasyon (lider yineledi):** geçici `src/y411-mutasyon.ts` (`'portal/parent'`) → bekçi KIRMIZI, ileti dosya + satırı gösterdi → dosya silindi → üç kalıntı bekçisi 54 / 54 yeşil |
| "Yalnız yorum" ölçütleri | SQL, ortak paket, sunucu programı ve ikinci turun 12 kaynak dosyasında yorum dışı fark 0; yorum dışı satırı değişen dosya kümesi dalga 1 ile aynı |
| `git diff --stat -- apps/web/package.json apps/web/package-lock.json .github supabase/migrations` | boş |

**Dosyalar:** değişen 136 · taşınan 3 · silinen 1 · yeni 3 (iki test + lider aracı). Alan başına: `apps/web/src` 72 ·
`apps/web/tests` 39 · `apps/web/e2e` 10 · betik 2 · ortak paket 4 · sunucu programı 3 · pgTAP + seed 11.

**F10 ile dokunulan liste dışı test dosyaları:** P2 — `abonelik-kalinti-bekcisi`, `sentry-import-bekcisi`,
`features/yardim-icerik` (567 → 566) ve `design-guard` (41 → 40): silinen `teacher-portal/messages.ts` sayım
tabanlarını düşürdü. P3 (ikinci tur) — `classes-list`, `eski-yol-yonlendirme` (yalnız başlık yorumu), `settings-privacy`,
`setup.ts`, `shared/absence`, `ui/layout`, `routes/health`, e2e `analitik`, `global-setup`,
`ogretmen-odasi-yonlendirme` (yalnız başlık yorumu), `veri-disa-aktarma`, pgTAP `128`, `28`, `71` — hepsinde yalnız yorum.

**Bekçi izin listesi (lider dosyada doğruladı):** yönlendirme — `routes/router.tsx`, `eski-yol-yonlendirme.test.tsx`,
`e2e/ayarlar-yonlendirme.spec.ts`, `e2e/ogretmen-odasi-yonlendirme.spec.ts` · yokluk iddiası — `nav-items-ozet.test.ts`,
`ui/sidebar.test.tsx`, pgTAP `83`, `86` (`role_can('owner','messages.center')` = false), `128`, `146` · tarihçe sabiti —
`features/data-export-paketler.test.ts`. Bekçinin bilinen sınırları (P4 bildirdi): izin dosya düzeyinde (izinli
dosyaya yazılan yeni kalıntı görülmez); dosya YOLLARI taranmaz; `./messages` gibi kısa göreli ithal desen olamaz.

**Ölçülmeyenler:** veli kaydı formundaki yeni not açıklaması ekranda açılmadı (metin farkta doğrulandı) · showcase
"kilitli" örneği 375 px genişlikte ayrıca ölçülmedi · `ui:tara` ikinci turdan sonra yinelenmedi (ikinci turda yalnız
yorum ve bir tarama betiği satırı değişti) · P2'nin tam koşusunda bir kez kırmızı görülen `use-devir.test.tsx` lider
koşularında (3 kez) geçti; nedeni kanıtlanmadı.

**Lider kusurları:**
1. Süpürme aracı gevşek yazıldı ("yok", "yerine", "yönlendirir" işaret sayıldı; ±3 satır pencere) — "işaretsiz 0"
   ölçütü bayat yorumların dörtte birini kaçırdı; işçiler bildirdi, ikinci tur ve kullanıcı onayı gerekti.
2. Araç satıra bölünmüş adları ve dize içindeki `//` işaretini ayırt edemiyor (kaba yorum ayrımı); bekçinin kendi
   dosyası elle hariç tutuldu.
3. `e2e/yardim-merkezi.spec.ts` kartta "bayat yorum" diye listelendi; ifade dosyada yoktu (Y4-9a devrinden ölçmeden
   kopyalandı).
4. Dalga 1'de `/messages` tarama betiğinden çıkarılırken yerine `/meeting-notes` eklenmesi karta yazılmadı (P3 buldu).

**İşçi kural sapması (kendi bildirdi):** P3 dalga 1'de izinli olmayan salt okunur bir `psql … select` koştu; çıktıyı
atmış, sonucu kullanmamış — veri değişmedi. İkinci turda yinelenmedi.

**Dersler (kart yazımı):** (a) ölçüm aracı karta girmeden önce YANLIŞ POZİTİF için de sınanır — "işaretli" saydığı
satırlardan 20'si okunur; (b) işaret sözcüğü listesi yalnız açık söküm sözcükleri ve koşu etiketi olur; (c) bir adres
listeden çıkarılırken yönlendiği yaşayan adresin listede olup olmadığı ölçülür; (d) devir listesindeki bir madde karta
yazılmadan önce dosyada aranır; (e) sıkı ölçüt baştan yazılırsa ikinci tur ve ek onay gerekmez.

**Kapsam dışı bulgular (dokunulmadı → Y4-11b metin listesi / Y5):**
- **Ekranda görünen bayat metinler:** `/settings/kayit/kvkk` — "Veliler kendi veri paketlerini veli portalındaki …
  kartından indirebilir…" (`PRIVACY_METIN.disaAktarmaSilme.aciklama`); `veliTalepleri` iletişim kutusu ve boş durum
  metinleri; `MEDIA_METIN.galeri` ("Kimlerle paylaşılsın?", "…ilgili sınıfın velilerine görünür…", "Atanmış sınıfınız
  yok"); `BULTEN_METIN.altbaslik` ("…velilerle paylaşın") ve `veli` grubu; iki `yetkisiz` kopyası ("Bu ekran öğretmen
  ve yöneticilere açıktır."); showcase `tokens-section.tsx` "veli portalı banner'ı" açıklaması.
- **Kullanılmayan kod:** `UretilenBelgeler` `mod="veli"` dalı (kaynakta geçiren yok).
- **Bekçi kapsamı dışındaki kalıntılar:** `apps/web/vite.config.ts` `DOM_TS` listesinde olmayan iki test dosyası
  (`tests/features/messages.test.ts`, `tests/features/parent-portal-api.test.ts`); `apps/web/eslint.config.js`
  yorumunda silinmiş `use-messages-realtime.ts`.
- `tests/kontrast.test.ts` başlıklarında "veli Bugün h1" ve "sohbet balonu" ekleri · pgTAP'te Y4-10'da düşen beş tablo
  ve on iki işlev için `hasnt_table` / `hasnt_function` iddiası yok (katalog sayımları ölçüyor).

## Sonraki kartlara devirler

- Y4-11b: `teknik-mimari.md` §5 / §11 (ve §9.4 öğe sayısı), README'ler, "hazırlayan" envanteri (K-Y4-9), aşama planı
  kapanışı, CLAUDE.md "4 durum" kuralı ve "Bu Projeye Özel" rol listesi, `dev`'e toplu push onayı.
- Y5: sayfa içi `can()` / yetkisiz dalları (50 dosya), `_shared/hukuki-surum.ts`, yaşayan işlev gövdelerindeki yorumlar,
  Y4-10 devirleri.
- Y6: "kilitli" çeşidinin sağlık ekranlarına bağlanması (koşul + kapsam listesi + açma rehberi bağlantısı).
- Y7: giriş ekranı marka panelindeki veli cümlesi. Y10: hukuki metinlerde daveti anan satırlar (K-YW-53).

## Onay

- [x] (kullanıcı onayı 2026-11-30: "Onaylıyorum") K-Y4-11 (Y4-11 ikiye bölünür) + paket kartı (dört paket, iki dalga; silme / taşıma listesi; F1 – F10 — F2 ve F5
      arayüz metinleri, F4 kod silme onayı ve F10 önceden onaylı istisna dahil)
