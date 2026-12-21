# 69 · Bağımsız Veliler Ekranı — Kapanış Raporu (G68)

**Tarih:** 2026-09-18 · **Dal:** `dev` (push: bkz. §4 bulut satırı) ·
**Spec:** `docs/superpowers/specs/2026-09-18-g68-veliler-ekrani-design.md` ·
**Plan:** `docs/superpowers/plans/2026-09-18-g68-veliler-ekrani.md` (Dalga A, B, C1, C2, D, D-1, E) ·
**Üst belge:** yol haritası Faz 8 madde 8.4 ← `teknik-mimari.md` §11.1 #34, §15.1 v1.1 ·
**Mimari:** teknik-mimari.md §7.2x (YENİ) / §7.2c (`guardian.updated`, `guardian.linked`, `guardian.unlinked`) / §11.1 #34 / §15.1 / §19 ·
**Yöntem:** `fable-opus-sonnet` × 6 koşu (A kabul tur 2; B, C1, C2, D, D-1 kabul tur 0; C2'nin ilk koşusu yanlış cwd yüzünden durduruldu).
Toplam alt-ajan maliyeti ≈ 4,72 M token / 28 ajan / ≈ 177 dk (2,9 saat) (§3). Kullanıcı kararları: K1 (b) iki sekme (Veliler + Diğer kişiler) ·
K2 (a) kurucu/yönetici tam yetki · K3 (a) tam düzenleme RPC'leri · K4 (a) okul geneli kişi kuyruğu mevcut RPC'lerle · görsel tur (a) hepsini kapat.

## §1 Özet

Velileri çocuk formundan bağımsız, okul geneli bir ekranda yönetir: arama/süzgeçli liste, sağdan açılan detay (iletişim, çocuk bağları + bayraklar,
evrak derin linkleri), düzenleme, çocuk bağlama/bağ kaldırma (`son_temsilci` koruması), portal daveti, KVKK silme; ikinci sekmede okul geneli
"Diğer kişiler" kuyruğu (bekleyen talepleri onayla/reddet, onaylıyı düzenle/sil).

| # | Kalem | Sonuç |
|---|---|---|
| A | SQL | `update_guardian` (biçim + org içi telefon tekilliği, değişen alan denetimi, `national_id`/`occupation` dokunulmaz) · `link_guardian_child` (`zaten_bagli`, bayrak varsayılanları, değişmez trigger'ı) · `unlink_guardian_child` (`son_temsilci` ön denetimi); migration `20260918100000`; pgTAP 116 (32); katalog +3 eylem + Türkçe etiketler |
| B | Veri katmanı + metinler + hook | `features/guardians/{api, messages, use-veliler}` — PostgREST gömmeli liste (`child_guardians → children → classes`, `invitations`), portal durumu türetimi, imleçli sayfalama (`useImlecliListe`), `?sekme=` URL parametresi, 300 ms arama, 8 mutasyon + invalidasyon, `mapGuardianError` (11 kod + ortak katman) |
| C1 | Bileşenler | `VeliListesi` · `KisiListesi` (durum makinesi pending → Onayla/Reddet, approved → Düzenle/Sil, rejected → İşlem yok) · `KisiRetDialog` · `KisiDuzenleDialog` · `VeliDetaySheet` · `VeliDuzenleDialog` · `CocukBaglaDialog`; 5 test dosyası |
| C2 | Rota + menü + showcase | `/guardians` (lazy, `child.create` kapısı, iki sekme), menü "Veliler" (yalnız yönetici ağacı, Öğrenciler'in ardında), showcase bölümü; C1 bulguları (Promise'li dialog kapanışı, `PORTAL_ETIKET` tek kaynak) |
| D | e2e | `veliler.spec.ts` (okul → 2 çocuk farklı velilerle → bekleyen kişi talebi → arama → detay → telefon düzenle → ikinci çocuğu bağla → Kişiler onayla → DB kanıtı) · `kurulum.ts` +4 yardımcı |
| D-1 | Görsel tur | F-1 evrak derin linki (`/children/:id?sekme=evrak`; çocuk kartı `?sekme=` ilk sekmeyi okur, geçersiz değer → genel) · F-3 çocuk bağla üç durum (yükleniyor / aday yok / arama sonucu yok) · F-12 mobil sheet alt çubuğu dikey tam genişlik · F-2 üç dialog açıklaması · F-4 iki sütun bayrak ızgarası · F-6 kişiler arama placeholder'ı · F-8 ret açıklaması (CONTACTS metni) · F-9 'Kişiyi Düzenle' + satır içi Teslim Alabilir · F-11 mobil süzgeçler tam genişlik · C2 düşükleri (e-posta mesajı `epostaBicim`, rota URL assert'i) · D düşüğü (`cocukVelileriniGetir` org süzgeci); Opus DÜŞÜK ×3 → §5 #8-10 |

## §2 Commit tablosu (`dev`)

| Commit | Tip | İçerik |
|---|---|---|
| `572c6efc` | docs | Spec + plan |
| `413f963a` | feat | Dalga A: 3 RPC, pgTAP 116, katalog +3 |
| `92e1f656` | docs | Plan A notu |
| `adce8e70` | feat | Dalga B: api/messages/hook + testler |
| `3b67e390` | docs | Plan B notu (C1/C2 bölümlemesi) |
| `aef64e2e` | feat | Dalga C1: 7 bileşen + 4 test |
| `cc88c54d` | docs | Plan C1 notu (Workflow cwd dersi) |
| `000f8e4b` | feat | Dalga C2: rota, menü, showcase, C1 bulguları |
| `57db0d4c` | docs | Plan C2 notu |
| `a906ec7f` | test | Dalga D: e2e + 4 yardımcı |
| `353f4bc7` | docs | Plan D notu + görsel tur bulguları |
| `d65a9b75` | fix | Dalga D-1: F-1..F-12 + C2/D düşük bulguları |
| `29cff45f` · `8e5bb9df` | docs | Rapor 69, teknik-mimari §7.2x/#34/§15.1/§19, CLAUDE.md damga, yol haritası, plan E notu; bulut kanıtı |
| `dfdda0d1` · `38b1ec39` | docs | Dalga F planı (§5 açık kalemleri) + F1 notu |
| `56a84fd0` | refactor | Dalga F1: `@shared/children-sabitler` + `children-import-sabitler` (zod'suz), messages yaprakları, e2e gerçek importlar, import-zinciri bekçisi, `formatPhoneTR`, `mapDavetError` |
| `067883de` | fix | Dalga F2: takma adlı sınıf süzgeci gömmesi, sekme sayaçları, davet bekliyor, telefon biçimi, mobil kişiler şeridi, testler, e2e +2 adım |
| (bu commit) | docs | Rapor 69 Dalga F güncellemesi, teknik-mimari §7.2x, plan F2 notu |

## §3 Workflow koşu istatistikleri

| Koşu | Run ID | Ajan | Token | Süre | Sonuç | Bulgular |
|---|---|---|---|---|---|---|
| G68-A | `wf_320e5377-4cf` | 9 | ≈ 1,20 M | 38,8 dk | kabul, **tur 2** | kritik: `text[] || 'literal'` 22P02 → `array_append`; yüksek: `etiketler.ts` derleme kapısı (kapsam genişletme) |
| G68-B | `wf_412b20f4-f7b` | 4 | ≈ 0,69 M | 27,8 dk | kabul, tur 0 | orta: `talepEden` için `requested_by` seçilmiyor (sözleşme boşluğu); düşük ×3 (süzgeç etiketi, inner-join yan etkisi, `enabled`) |
| G68-C1 | `wf_8f10ef46-1a1` | 4 | ≈ 0,92 M | 33,5 dk | kabul, tur 0 | orta ×2 (dialog kapanışı sonucu beklemiyor; portal etiketi iki yerde); düşük ×4 |
| G68-C2 | `wf_618db349-2cc` | 4 | ≈ 0,74 M | 27,8 dk | kabul, tur 0 | düşük ×2 (`epostaBicim` ölü metin; rota testi URL assert'i) — ilk koşu `wf_49f22581-3af` yanlış cwd, durduruldu |
| G68-D | `wf_18f3f4f4-7cf` | 3 | ≈ 0,54 M | 27,7 dk | kabul, tur 0 | düşük ×2 (metin kopyası — zod zinciri; `cocukVelileriniGetir` org süzgeci) |
| G68-D1 | `wf_13239dee-424` | 4 | ≈ 0,64 M | 21,3 dk | kabul, tur 0 | (bkz. §1 D-1) |
| G68-F1 | `wf_a5f4c848-b41` | 3 | ≈ 0,56 M | 33,8 dk | kabul, tur 0 | düşük ×3 (bekçi çok satırlı import, bayat yorum, negatif dal okuyucusu) → F2 |
| G68-F2 | `wf_1bbba5d9-030` | 4 | ≈ 0,72 M | 32,5 dk | kabul, tur 0 | düşük ×2 (bilgi: fake timer yerine findByText; e2e sınıf adımı aramayı temizler) |

Toplam: 35 ajan, ≈ 6,00 M token, ≈ 243 dk (4,1 saat). Ret: A tur 0 ve tur 1 (kritik/yüksek).

## §4 Kapanış kapısı (Fable, 2026-09-18)

| Kapı | Sonuç |
|---|---|
| `npx tsc --noEmit` · `npm run lint` | temiz (her dalga) |
| Tam vitest | **354 dosya / 6417 test** yeşil |
| pgTAP (`db reset` + `test db`) | **121 / 5809 PASS** (116 `plan(32)`) |
| `npm run build` · `check:bundle` | temiz; ilk yükleme 247,82 / 260 KB |
| e2e | `veliler` (3,7 s) · `sube-dagitimi` (2,6 s) · `yil-devri` (3,3 s) yeşil (12,1 s) |
| Görsel tur | 1280/375 × açık/koyu, `.playwright-mcp/g68/01-22`: liste, arama, boş durum, detay sheet, düzenle + doğrulama, çocuk bağla (boş/aday listesi), bağı kaldır onayı + `son_temsilci`, kişiler kuyruğu (Bekliyor/Tümü), ret notu + doğrulama, kişi düzenle, yetkisiz (öğretmen) + menü gizleme; konsol yalnız beklenen 400'ler |
| Dalga F kapısı (2026-09-18) | tam vitest **355 / 6460** · `tsc` · lint · build · bundle 247,84 KB · e2e **4 / 4** (`ogrenci-ice-aktar`, `sube-dagitimi`, `veliler`, `yil-devri`; 18,2 s) — `veliler`/`ogrenci-ice-aktar` artık GERÇEK messages importlarıyla |
| Bulut | push `a18d2d74..29cff45f` (13 commit) → CI `35335787777` **yeşil** (10:39 → 11:03, 23,5 dk) → otomatik e2e `35337687452` aynı dakika (K8) **13 / 13 yeşil** (2,6 dk; `veliler` dahil) |
| Bulut (Dalga F) | push `8e5bb9df..efa365ac` (9 commit) → CI `35360120198` **yeşil** (15:04 → 15:27) → otomatik e2e `35362515563` **13 passed (3.0m)** (`veliler` + `ogrenci-ice-aktar` gerçek messages importlarıyla) |

## §5 Kapsam dışı devirler

**Dalga F (2026-09-18, kullanıcı kararı "açık kalemleri tamamla"): #1-#6 ve #8-#10 KAPANDI** (F1 `56a84fd0`, F2 `067883de`); #7 bilinçli
karar, kalem değil. Kalanlar aşağıda işaretli.

1. ✅ (F1) **e2e metin kopyası:** `GUARDIANS_METIN`/`CHILDREN_METIN` spec'e import edilemiyor — `@shared/children` `zod` değer importu, Playwright çalışma zamanı `apps/web/node_modules/zod`'u çözmüyor (ogrenci-ice-aktar.spec.ts ile aynı "METİN KAYNAĞI KARARI"); `veliler.spec.ts` başında yerel kopya. Kalıcı çözüm: messages.ts'leri zod'suz yaprak modüllere ayırmak ya da e2e için `tsconfig-paths`/Vite çözümleyicisi — ayrı teknik iş.
2. ✅ (F2) **Sınıf süzgeci + çocuk sütunu:** `classId` süzgeci `!inner` gömme kullandığından satırın çocuk listesi yalnız o sınıftakileri gösterir; "Birden çok çocuğu olanlar" da o sınıfta 2+ çocuk sayar (belgeli, bilinçli).
3. ✅ (F2) **Kişi telefonu ham biçimde** (`05551114455`) — `child_contacts.phone` maskesiz saklanıyor; gösterim maskesi (`maskeli-deger`) ayrı karar.
4. ✅ (F2) **Toplam sayaç yok:** imleçli sayfalamada sekme başlığında sayı gösterilmiyor (`sekmeler.sayi` kaldırıldı); `count` isteği ayrı karar.
5. ✅ (F2) **`zaten_bagli` iki kaynaklı:** `link_guardian_child` (baskın) ve `create_parent_invitation` (veli zaten portalda; UI davet düğmesini kapattığından yalnız yarışta görünür) aynı kodu paylaşır.
6. ✅ (F2) **Portal daveti yeniden gönderme:** `davet_gonderildi` durumunda düğme etkin, RPC `davet_zaten_var` ile reddeder (toast); "daveti yenile" akışı yok.
7. Çocuk kartındaki `?sekme=` yalnız ilk render'da okunur (teacher.tsx'in URL-tek-kaynak kalıbından farklı, bilinçli — mevcut `setSekme` çağrıları korunur).
8. ✅ (F2) (Opus D-1, düşük) "Diğer kişiler" süzgeç şeridi 375'te sabit genişlik + sarma (Veliler sekmesi tam genişlik) — yatay taşma yok, iki sekme farklı davranıyor; tek satırlık hizalama.
9. ✅ (F2) (Opus D-1, düşük) `cocuk-bagla-dialog.test.tsx` F-3'ün "arama dolu → aramaSonucYok" dalı için pozitif test yok (yalnız negatif assert).
10. ✅ (F2) (Opus D-1, düşük) `veli-duzenle-dialog.tsx` e-posta şeması yorumu yanıltıcı (union'un ikinci dalı çalışıyordu; ölü metnin tek nedeni `emailSchema`'nın sabit mesajıydı) — yalnız yorum.

## §6 Dersler

- **Tip sözleşmesi metinle birlikte okunmalı:** `kisiler.sutunlar.talepEden` metni vardı, `ContactRow`'da alan yoktu — Opus bölerken sözleşmeyi metin sözlüğüne karşı kontrol etmeli.
- **PostgreSQL `text[] || 'literal'`** `anyarray || anyarray` çözülür (22P02) — `array_append` kullan (Dalga A kritik bulgu).
- **Katalog +N eylem = üçlü:** `packages/shared/src/audit-actions.ts` + `features/audit/etiketler.ts` (`Record<AuditAction,string>` derleme kapısı) + teknik-mimari §7.2c.
- **Workflow cwd = depo kökü:** Bash'te `cd apps/web` birincil dizini kaydırır; Workflow oradan başlar (betik yolu `-apps-web` ekli) — her Workflow'dan önce köke dön (hafıza `workflow-cwd-repo-koku`).
- **Görsel turda toast kanıtı:** sonner 4 s sonra kaldırır; MCP araç gecikmesi ekran görüntüsünü kaçırır — `MutationObserver` ile ekleme/silme zamanı kaydet, "toast yok" diye yanlış alarm verme.
- **Dialog kapanışı mutasyon sonucunu beklemeli:** Promise'li prop sözleşmesi (`onReddet(...) => Promise`) hata durumunda kullanıcının notunu korur.
- **Yeni RPC'nin hata kodları çağıran hook'un TÜM yollarıyla eşleşmeli:** kişi/davet RPC'lerinin `kayit_referansli`/`abonelik_yok`/`davet_zaten_var` kodları `mapGuardianError`'a sonradan eklendi.
- **e2e messages importu:** zod zinciri taşıyan messages dosyaları Playwright'ta çözülmez — kalıcı çözüm (F1): sabitler zod'suz `@shared/*-sabitler` modüllerinde, messages yalnız oradan DEĞER ithal eder; `tests/e2e-import-zinciri-bekcisi.test.ts` her spec'in import zincirini tarar.
- **PostgREST takma adlı gömme:** süzgeç için `alias:iliski!inner(...)` ikinci gömmesi kullanılınca veri dalı tam kalır (F2 — sınıf süzgeci çocuk sütununu daraltmaz).

## §7 Belge etkileri

teknik-mimari §7.2x (YENİ) · §7.2c (Dalga A) · §11.1 #34 ✅ · §15.1 v1.1 · §19 satırı · CLAUDE.md damga `20260918100000` · yol haritası 8.4 KAPANDI ·
plan E notu · hafıza `g68-veliler-ekrani` + `kalan-isler-yol-haritasi` + `workflow-cwd-repo-koku`.
