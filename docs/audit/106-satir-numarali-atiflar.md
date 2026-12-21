# Rapor 106 — Satır numaralı `router.tsx` / `guards.tsx` atıfları (yorumlarda) ve `sidebar.test.tsx:236` G16 bekçisi

Tarih: 2026-10-07 · Durum: **KAPANDI** (yerel `dev`, push yok) · Plan: `docs/superpowers/plans/2026-10-07-g106-satir-numarali-atiflar.md` (`5fd10d16`) · Kod: `41fc957a`

## 1. Kapsam ve karar

- Kaynak: rapor 105 §10 — G105-6 denetçisinin bulgusu: `router.tsx` / `guards.tsx`'e satır numarasıyla atıf yapan 21 yorum satırı (15 dosya) depoda sürüyor; çoğu bugün başka satıra düşüyor (`router.tsx:147` → `LotteryPreregPage` lazy, `guards.tsx:73` → `RedirectIfAuth` gövdesi, `router.tsx:295-297` → lazy tanımları; yalnız `guards.tsx:199-204 RequireNotAccounting` hâlâ doğruydu).
- Kullanıcı kararları (birebir): "Sırada ne olsun?" → **"G106: satır numaralı atıflar"**; plan onayı → **"Onayla, koşuyu başlat (Önerilen)"** (sidebar testi: G16 bekçisine dönüştür).
- Tasarım: satır numarası düşer, simge / `path:` literal'i / yorum başlığı yazılır — yeniden ölçülmüş numara YAZILMAZ (bu sınıf her düzenlemede sürüklenir); tek tarihçe atfı (`use-platform-admin-self.ts:5`, taşınma kaynağı) "o tarihte" işaretiyle kalır. `sidebar.test.tsx:236`: G16'dan beri "Hesaplar & Davetler" hiçbir rolde render edilmediği için koşulsuz geçen test, G16 bekçisine dönüştü ("Ayarlar" bağlantısı görünür + "Hesaplar & Davetler" yok + "Personel" görünür; `it` sayısı 26 sabit).
- Kapsam dışı (bilinçli): diğer dosyalara dizin önekli satır numaralı 138 yorum atfı (121 ölçülemedi, 1 kesin bayat — `gunun-akisi.tsx:8` "routes/dogrula.tsx:24-35", dosya 25 satır —, 16 tarama dizinleri dışı). Ayrı iş; kullanıcı kararı.

## 2. Koşu

| Koşu | Bölümleme | Sonuç | Kod | Ölçü |
|---|---|---|---|---|
| `wf_622ed3ff-e20` (dosya yoluyla) | Sonnet-A `src/` 10 dosya (#1–#12) · Sonnet-B `tests/` + `e2e/` 5 dosya (#13–#21) + `sidebar.test.tsx` | kabul, tur 0; devir 0 | `41fc957a` | ≈ 0,85 M token · ≈ 44 dk |
| `wf_d2dcc33d-0d8` — G106-1 (denetçinin bulduğu 4 atıf: `guards.test.tsx:542`, `:880-881`, `muhasebe.spec.ts:32`, `guards.tsx:102`) | tek Sonnet, 3 dosya / 5 yorum satırı | kabul, tur 0 | `8675f357` | ≈ 0,47 M token · ≈ 27 dk |

- **G106 notları:** Fable bulguları (düşük): planın önerdiği test adı tek tırnaklı dizge içinde kesme işareti taşıyordu (Sonnet-B uyarladı); bağlayıcı tarama deseni dört biçimi kaçırdı → G106-1.
- **G106-1 notları:** Fable bulguları (düşük): plan çıpası `guards.tsx:357` yanlıştı (doğrusu `:386`; yoruma numara yazılmadığı için etkisiz); `guards.tsx:102` alıntısı `<Navigate to="/" />` koddaki `replace` ekini taşımıyor (yorum doğruluğu, küçük); `guards.tsx:98` "use-organization.tsx:132" başka sınıftan bayat atıf (kapsam dışı); kartlarda "CLAUDE.md'den" denen "yalnız Edit aracı" kuralı plan kuralıdır (CLAUDE.md'de yok) — kart metni kaynağı doğru anmalı.
- **Fable bulguları (G106, düşük):** planın bağlayıcı tarama deseni aynı sınıftan dört biçimi kaçırdı — çıplak `(:NNN)`, satır sonunda bölünmüş `router.tsx:` ⏎ `NNN`, `(satır NNN)`, hedef dosyanın kendi içinde `satır NNN` (G106-1 ile kapandı); planın önerdiği test adı tek tırnaklı dizge içinde kesme işareti taşıyordu (Sonnet-B uyarladı). G106-1 planında betiğin `child_process.execSync` ile aldığı taban Windows'ta cmd.exe tırnaklaması yüzünden 0 çıktı; Git Bash'te yeniden ölçüldü (3). Dersler hafızada (`kart-yazim-olcumleri` #9–#11).

## 3. Kapılar

- Opus: Tarama (`(router|guards)\.tsx(:| satır )[0-9]+`, "o tarihte" hariç) 21 → 0; her yeni simge koda karşı doğrulandı; 15 atıf dosyasında yorumsuz transpile çıktısı HEAD ile aynı; `sidebar.test.tsx` `it` 26 sabit; satır sonları ve satır sayıları dosya dosya sabit (`guards.tsx` 397); `tsc` 0, eslint 0, tam vitest 485 / 8967.
- Fable: `tsc` 0, `lint` 0, `build` 0 (245,66 KB / 260 KB), vitest 485 / 8967; bağımsız transpile karşılaştırması ve tarama yeniden ölçüldü.

## 4. Dersler

- Satır numaralı atıf, kodun her düzenlenmesinde sürüklenir; yorumlar simge / çıpa adıyla atıf yapar (G104-1 §11.2 emsali, G105-5/6, G106). Kalan sınıf (diğer dosyalara 138 atıf) için aynı yöntem: hedef dosya + satır sayısı ölçülür, "dosyası olmayan / satır sayısını aşan" alt sınırı kesin bayattır.
- Kart yazım dersleri hafızada (`kart-yazim-olcumleri` #1–#10).

## 5. 🔒 Kullanıcı adımları

- Yayın kararı: G102–G106 yerelde (`dev` origin'in önünde); `dev`'e toplu push ve dev→main PR yalnız açık talebinizle.
