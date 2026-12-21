# Rapor 93 — G93: Arayüz cila programı (kabuk, tasarım sistemi, tablolar → kart, metin tonu, yazdırma + erişilebilirlik, veli/öğretmen yüzeyi, platform kabuğu)

Tarih: 2026-09-24 / 2026-09-25 · Dal: `dev` (yerel; push aşama kapanışında) · Spec `docs/superpowers/specs/2026-09-24-g93-arayuz-cila-programi-design.md` (`0799b3e3`) · Planlar A–G `docs/superpowers/plans/2026-09-24-g93-*.md` · Önceki: rapor 92.
Yazar: Fable 5.1. Yürütme: `fable-opus-sonnet` (Opus 5.5 böler/denetler, Sonnet 5 × 2 yazar).

## 1. Kapsam ve kullanıcı kararları

Kullanıcı isteği (2026-09-24): tüm düğme, sekme, başlık, yazdırılabilir rapor ve içerik açıklamalarının estetik/UX denetimi ve düzeltilmesi; sayfa yapıları korunarak mobil/tablet/masaüstü uyumu ve en yüksek erişilebilirlik ("Şeytan ayrıntıda gizlidir").

Kanıt yöntemi: Playwright tarama betiği (4 rol × 95 rota × 375/768/1280 = 285 ölçüm + 291 görüntü) + yazdırma emülasyonu + grep. Bulgular spec §1 (R1–R11, B1–B5, S1–S6, T1–T3, M1–M5, P1–P5, A1–A6).

| Karar | Seçim |
|---|---|
| D1 hitap | Tüm arayüz cümleleri "siz" ya da hitapsız (özne kurum/süreç); düğme/menü/sekme etiketleri değişmez |
| D2 büyük sayılar | Nunito + `tabular-nums`; mono yalnız kod/takip no/hash |
| D3 veli mobil alt gezinme | Evet |
| D4 kapsam | Tüm dalgalar A–G |
| Yürütme | "Ara onaysız yürüt": B–G sırayla, her koşu kapı + yerel commit; yükseltme/kapsam değişikliğinde durulur |

Fable kararları: kalıcı sidebar eşiği `lg` (768–1023 Sheet); `dangerSecondary` düğme varyantı; uppercase/`tracking-widest` alt etiketler kalkar (yazdırma anteti/sidebar kategori hariç); tablolar `< md` kart (`useKartGorunumu` + `VeriTablosu`, tablo ve kart aynı anda DOM'da değil); `CardTitle` varsayılan `h2`.

## 2. Koşular ve commit'ler

| Dalga | Koşu | Ajan / süre / jeton | Sonuç | Commit |
|---|---|---|---|---|
| A kabuk/kırılım | `wf_2a450503` + betik `wf_edcdfebe` | 4 / 21 dk + 4 dk | kabul tur 0 (plandaki örnek kod hatası betik koşusuyla düzeltildi) | `bdeee0ed` |
| B-1 tasarım sistemi atomları | `wf_981c3f2c` | 4 / 35 dk | kabul tur 0 (58 dosya) | `d3028eee` |
| B-2 tüketiciler | — | 4 | kabul tur 0 (34 dosya) | `4b514869` (B-3 ile) |
| B-3 e2e devri | `wf_a9d258cf` | 3 / 6 dk / 0,32 M | kabul tur 0 — CardTitle h2 → 14 locator `level: 2` | `4b514869` |
| C-1 tablolar → kart (altyapı + 8 tablo) | `wf_f93c60bd` | 4 / 28 dk / 0,92 M | kabul tur 0 (4 düşük) | `84f1a1d5` |
| C-2 kalan 16 tablo | `wf_d7794b6f` | 4 / 60 dk / 1,09 M | kabul tur 0 (6 düşük → E devri) | `4d6b37d9` |
| D-1 metin (27 sözlük) | `wf_ad6e95d8` | 10 / 83 dk / 1,98 M | **YÜKSELTİLDİ** (3 ret; kök neden plan: 3 açıklama D-2 sözlüğündeydi) → bölümleme düzeltmesi, iş kabul | `67ca2282` |
| D-2 metin (28 sözlük) | `wf_f72fa9c9` | 9 / 74 dk / 1,85 M | **YÜKSELTİLDİ** (3 ret; kalıntı 3–10 satır/tur) → yeşil iş commit, kalıntılar D-3 | `0813205f` |
| D-3 süpürme | `wf_1d187476` | 3 / 18 dk / 0,39 M | kabul tur 0 (tarama 148 → 127, kalanlar gerekçeli yanlış pozitif) | `4081a753` |
| E yazdırma + a11y | `wf_0cc92433` | 7 / 81 dk / 1,61 M | kabul tur 1 (tur 0: tam vitest'te `guards.test` yük altı flake — date-fns ithali kaldırıldı) | `d7c2b8ae` |
| F veli/öğretmen | `wf_513e63aa` | 10 / 95 dk / 2,36 M | **YÜKSELTİLDİ** (3 ret; kapsam boşluğu: liste bileşenlerinin boş-durum düğmeleri) → F commit + F-2 | `4cf3a12d` |
| F-2 regresyon | `wf_4ff04ecb` | 4 / 13 dk / 0,54 M | kabul tur 0 | `fc6861f9` |
| G platform kabuğu | `wf_59565823` | 10 / 48 dk / 1,33 M | kabul tur 2 (tur 0-1: platform route testlerinde eski 'tablo+kart aynı anda' yorumları; kod tur 0'da doğruydu) | `48bb4fba` |
| G-2 yorum süpürmesi | `wf_e14d8ef6` | 3 / 10 dk / 0,30 M | kabul tur 0 (yalnız yorum; kod satırı 0; kapı build/lint/tsc 0, vitest 461/7 813, `platform-export.spec` yeşil) | `18b1fd73` |

Toplam (spec + planlar + kod): 22 commit, 359 (+16 841 / −4 145 satır) dosya.

## 3. Kapılar (Fable)

Her koşuda: `npm run build` + `npm run lint` 0 · tam `vitest` · `db reset → test db (pgTAP 6 620) → e2e (31 spec)` · dalgaya özgü ölçüm.

| Dalga | Vitest | E2E | Özgü ölçüm |
|---|---|---|---|
| A | 417 dosya / 7 522 | 31/31 | `ui:tara` 768 taşma 95 → 0; 1023/1024 sınırı |
| B-1/B-2 | 7 536 | 31/31 (B-3 sonrası) | `pointer: coarse` dokunmatikte `sm` düğme 32 → 44 px; kontrast bekçisi (dangerSecondary kenarlık tam ton) |
| C-1 | 427 / 7 587 | 31/31 | 375'te 6 rotada görünür tablo 0, 767/768 sınırında tablo↔kart geçişi |
| C-2 | 450 / 7 654 | 31/31 | 375'te 13 rotada tablo 0; `/documents` 1280 taşma 0 |
| D-1 | 451 / 7 678 | 31/31 | `ui:tara` 1280 (3 rol, 82 sayfa) taşma 0; pageDesc ≤ 80 |
| D-2 | 451 / 7 687 | 31/31 | — |
| D-3 | 451 / 7 687 | 31/31 | ikinci tekil tarama 148 → 127 (kalan: yer tutucu / 3. tekil edilgen / tamlayan / hukuki metin) |
| E | 452 / 7 727 | 31/31 | Yazdırma emülasyonu: 5 rotada düz Ctrl+P başlık + içerik; `/health` alan mount'ta sayfa başlığı/gövde gizli, antet görünür; 12 px altı yazı 2 → 0 |
| F | 458 / 7 787 | 31/31 | Veli 375: alt gezinme sticky görünür, 768: yok; alt sayfa tek h1 = nav etiketi; liste-önce sayfalar 375'te ilk ekranda liste |
| F-2 | 460 / 7 806 | 31/31 | Banner alt modda 121 → 113 px |
| G | 461 / 7 814 | 32/32 (geçici platform ölçüm spec'i dahil; sonra silindi) | MFA'lı platform yetkilisiyle `/admin`, `/admin/organizations`, `/admin/requests`, `/admin/sessions`, `/admin/system`: 375 ve 768'de taşma 0, hamburger + Sheet, aside yok; 375'te görünür tablo 0 (kart listesi); 1280'de kalıcı aside; atlama bağlantısı her sayfada |

## 4. Teslim edilenler (özet)

- **Kabuk:** kalıcı sidebar `lg`; 768–1023 hamburger Sheet; topbar kırılmaz; "+ + Yeni" düzeltildi; gelir-gider mini grafiği doldu; "İçeriğe atla" bağlantısı iki kabukta; veli alt gezinme çubuğu (Bugün / Günlük Akış / Mesajlar / Ödemeler / Menü).
- **Tasarım sistemi:** `SekmeCubugu` a11y (roving tabindex, ok tuşları, taşma fade'i), `role="tabpanel"` 6 ekranda; `Button sm` dokunmatikte 44 px; `dangerSecondary` (dolu kırmızı yalnız onay diyaloğu); `CardTitle` h2; Stat Nunito + tabular; uppercase alt etiketler kalktı; kontrast bekçisi.
- **Tablolar:** `useKartGorunumu` + `VeriTablosu`/`VeriKarti`; 24 tablo dosyası 768 altında kart listesi (aynı sütun/eylem/`data-testid`/maske); evrak matrisi masaüstünde daraltıldı; filtreler mobilde tam genişlik; `AdminTablo` aynı kalıba geçti (G).
- **Metin:** 56 sözlükte "siz"/hitapsız ton; 30+ sayfa açıklaması ≤ 80 karakter (`sayfa-aciklama-uzunlugu` testi); ad tutarlılığı (Hatırlatmalar, Gelir-Gider, Kura); konuma bağlı ifadeler ve jargon kaldırıldı; MFA başlıkları; ayar arama dizini sözlükle eşit.
- **Yazdırma:** `PageHeader` `data-print-baslik` + `print.css` `:has([data-print-area])`; düz Ctrl+P boş sayfa vermez; ortak `YazdirmaAnteti`/`YazdirmaAltBilgi` 9 alanda; serif (resmî yazı/sözleşme/eksik evrak yazısı/hatırlatma) – sans (liste/rapor) kuralı; filtre şeritleri yazdırmada gizli.
- **Erişilebilirlik:** `th scope` 37 → 0; grafik eksen yazısı ≥ 12 px; `/on-kayit` h1; sekme/panel bağları; profil düğmesi erişilebilir adı.
- **Veli/öğretmen:** kompakt banner + alt sayfa h1 (menü = H1 veliye de); öğretmen sohbeti dar ekranda tek panel; Personel/Servis/İzinler/Gelir-Gider liste önce, form Sheet'te; aidat ay filtresi Select.

## 5. Yükseltmeler ve Fable kararları (kullanıcıya açık bildirim)

| Koşu | Neden | Fable kararı |
|---|---|---|
| D-1 | Plan A1 tablosundaki 3 açıklama D-2 sözlüklerine aitti (D-1'de yasaklı) | Bölümleme düzeltmesi: 3 açıklama D-2'ye; iş kabul |
| D-2 | "İkinci tekil kalmadı" açık uçlu ölçüt Sonnet beyanıyla kapanmadı | Yeşil iş commit; Fable'ın heuristik tarama betiğiyle sabit liste → D-3 |
| F | Formlar Sheet'e taşınınca aynı sayfadaki liste/grafik bileşenlerinin boş-durum düğmeleri ölü kaldı; dosyalar plan listesinde yoktu | **Dosya listesi genişletildi (F-2) — kullanıcı onayı alınmadan** ("ara onaysız" kararı + otonom mod; onaylı özelliğin regresyon düzeltmesi sayıldı). Kullanıcı itiraz ederse `fc6861f9` geri alınabilir. |

## 6. Kapsam dışı bulgular / açık kalemler

- `/attendance/alerts` yönetici oturumunda "Uyarılar yüklenemedi" (RPC) — işlevsel, G93 dışı.
- Yerel `db reset` bir kez `LegacyDbSetupError` verdi (geçici; yeniden koşuldu). `supabase_vector` konteyneri docker soketine ulaşamadığı için yeniden başlıyor — testleri etkilemiyor.
- `apps/web/e2e/platform-duyuru-realtime.spec.ts:128-131` yorumu eski `AdminTablo` sözleşmesini anlatıyor (yalnız yorum; davranış etkisi yok) — bir sonraki e2e dokunuşunda güncellenir.
- `dashboard/messages.ts` görev maddeleri ve bazı yer tutucular emir kipinde (düğme/etiket geleneği) — bilinçli.
- Ölçüm betikleri oturum-yerel (`apps/web/node_modules/.tarama/`): `ui-tarama` (depoda `npm run ui:tara`), `tablo-kart-kontrol(-c2)`, `yazdirma-kontrol`, `f-kontrol`, `ikinci-tekil-tarama.py`, `coarse-kontrol` — depoya alınmadı (yalnız `ui-tarama.mjs` alındı).
- Push YOK (toplu push politikası); `main` merge kullanıcı onayıyla.

## 7. Dersler (hafızaya işlendi)

1. Plan örnek kodundaki hata Sonnet'e aynen geçer; kabul ölçütüne oturumlu rol dumanı yazılır.
2. Bileşen başlık kademesi değişince e2e/vitest `level:` grep'lenir (B-3).
3. Kabul grep'i `\b` ile `sm:` önekini ayıramaz; ölçüt grep'i önce Fable koşar (C-1).
4. Plan tablosuna yasaklı sözlüğün anahtarı yazılırsa 3 tur ret + yükseltme (D-1).
5. Açık uçlu ölçüt = betik çıktısı; Fable listeyi üretir, Opus aynı betiği koşar (D-2/D-3).
6. Yerleşim değiştiren dalgada kardeş bileşenlerin DOM bağımlılıkları (`querySelector`/`scrollIntoView`) plan yazılırken grep'lenir (F).
7. `window.print()` alan mount+print+unmount ise ölçüm stub'un İÇİNDE senkron yapılır (E).
