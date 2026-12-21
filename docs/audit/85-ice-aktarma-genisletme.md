# 85 — G85 C6: İçe Aktarma Genişletmeleri (alt küme) — Kapanış Raporu

**Tarih:** 2026-09-22 · **Yazan:** Fable 5.1 (şef) · **Plan:** `docs/superpowers/plans/2026-09-22-g85-ice-aktarma-genisletme.md` (`3e5b62c3`) ·
**Üst belge:** envanter Rev. 2 §C6, G64 spec §8 · **Dal:** `dev` (canlı `aa9b3fed`; yerel commit'ler, push YOK) ·
**Yöntem:** brainstorming (bounded + G64 kalıbı; kullanıcı "C6 — önerilen alt küme") → `fable-opus-sonnet` × 2 koşu (A `wf_0aec07f5` kabul tur 2 → YÜKSELTİLDİ → D-1 tur 1 · B `wf_49cbbcb2` kabul tur 0).

## §1 Özet

G64 spec §8'in seçilen alt kümesi kapandı. **Öğrenci sihirbazı:** "zaten kayıtlı" satırlar isteğe bağlı güncellenir (sınıf, cinsiyet, eksik veli bağlantısı; ad/soyad/doğum/durum/fotoğraf rızası dokunulmaz; sayaçlar `guncellenecek`/`guncellenen`), CSV kabul edilir (`@shared/csv`, kütüphane yok), 2 000 satır / 5 MB'a kadar dosya 500'lük partilerle işlenir (önce tüm partiler önizlenir; yazma sırayla, ilk hatada durur — hepsi-ya-hiç PARTİ başına), çok kampüslü okulda sınıfsız satırlar için kampüs seçilir (`p.location_id`; `upsert_child_with_guardians` CREATE dalı `location_id` kabul eder — Opus keşfi: `children.location_id` NOT NULL ve trigger sınıfsız çocukta türetemiyordu). **Personel içe aktarma:** `import_staff` RPC (dry_run, ≤ 500, hepsi-ya-hiç, mükerrer ad + telefon/e-posta → atla, personel limiti RPC'de) + `/staff/import` üç adımlı sihirbaz (ortak `dosyayiTabloyaCevir` okuyucu) + denetim `staff_member.imported` (dört bekçi). Dalga A üç kez ret yiyip YÜKSELTİLDİ — kök neden Fable'ın plan kapsamında var olmayan bir test dosyası adı yazması (gerçek bekçiler `ls`'ten alınmadı; G79 dersi tekrar); kullanıcı "Kapsamı düzelt, D-1 başlat" dedi, D-1 tek Sonnet'le kapattı. Dalga B tur 0 kabul.

## §2 Karar tablosu (plan §0)

| # | Kalem | Sonuç |
|---|---|---|
| K1 | Mevcut kaydı güncelle | `p.guncelle` — `guncellenecek` durumu; yazmada doğrudan `update children` (class_id/gender coalesce) + eksik veli `child_guardians … on conflict do nothing` (is_primary false; mevcut bağlar korunur); erişilemeyen kampüsteki mevcut çocuk güncellenmez; denetim diff `guncellenen`; sihirbaz checkbox + "Güncellenecek" rozeti |
| K2 | CSV | `@shared/csv` `csvAyristir` (BOM, `;`/`,`/sekme, RFC 4180, `""` kaçış, tırnak içi satır sonu); `dosyayiTabloyaCevir(file)` genel xlsx/csv okuyucu; e2e CSV bloğu |
| K3 | 500 üstü (partiler) | parti 500 (RPC/EF aynen), dosya 2 000 satır / 5 MB; `partileriOlustur` tek kaynak `dogrula.ts` (D-1); önizleme partiler sırayla; yazma ilk hatada durur, sonuç adımı parti tablosu |
| K4 | Çok kampüslü sınıfsız satır | `p.location_id` fail-closed doğrulama (aktif + `current_location_ids`), tek kampüste yok sayılır; `upsert_child_with_guardians` CREATE dalı `location_id`; sihirbazda çok kampüste Select (varsayılan aktif kampüs) |
| K5 | Personel içe aktarma | `import_staff(p jsonb)` (staff.manage; rol/vardiya etiket|slug; mükerrer; dosya-içi mükerrer; `personel_limiti` RPC'de — `save_staff_member` uygulamıyor; hepsi-ya-hiç; denetim `staff_member.imported`); `/staff/import` + Personel sayfasında "İçe aktar"; pgTAP 124 plan(16) |
| K6 | Damgalar | `20260923210000` (A) / `20260923220000` (B); CLAUDE.md damga güncellendi |
| K7 | Kapsam dışı | vasi/rıza/sağlık · servis/aidat atamaları · veli daveti · personel parti/kampüs · e2e CSV fikstür dosyası |

## §3 Commit tablosu

| Commit | Tip | İçerik |
|---|---|---|
| `3e5b62c3` | docs | Plan |
| `871884cf` | docs | Plan yükseltme notu + D-1 kartı |
| `c528a825` | feat | Dalga A Sonnet-A — migration `20260923210000` + pgTAP 112 +8 + EF + `@shared/csv` + sabitler/tipler |
| `a5e31f92` | feat | Dalga A Sonnet-B (+ D-1) — sihirbaz güncelle/CSV/partiler/kampüs + testler + e2e |
| `31bc35bd` | feat | Dalga B Sonnet-A — `import_staff` + pgTAP 124 + dört bekçi + `@shared/staff-import` |
| `205ceb03` | feat | Dalga B Sonnet-B — `/staff/import` sihirbazı + testler + e2e |
| (bu belge) | docs | Rapor 85 · teknik-mimari (G64 notu, personel içe aktarma, §7.2c/§7.2q, §19) · CLAUDE.md damga · envanter C6 · hafıza |

## §4 Koşu maliyeti

| Koşu | Ajan | Token | Süre | Tur | Not |
|---|---|---|---|---|---|
| `wf_0aec07f5` (A) | 9 | ≈ 1,70 M | ≈ 82 dk | 2 → yükseltildi | Tur 0: [yüksek, B] sonuç adımı `guncellenen !== undefined` her zaman doğru; [yüksek ×2, B] KAPSAM DIŞI bekçiler kırmızı (`tests/shared/children-import.test.ts` 2 MB; `use-ice-aktar.test.tsx` tek argüman) — planda var olmayan `tests/features/children-import.test.ts` yazılmıştı (Sonnet-A yeni yarattı); [orta] parti mantığı iki kopya · Tur 1/2: aynı iki bekçi (kapsam dışı) → yükseltme. A tarafı tur 0'dan temiz (pgTAP 41/41, e2e 2/2) |
| `wf_f95af1ec` (A-D1) | 5 | ≈ 0,54 M | ≈ 21 dk | 1 | Kullanıcı kararı "Kapsamı düzelt": yanlış dosya silindi (4 test taşındı), 5 MB / 2 argüman beklentileri, hook `partileriOlustur` tek kaynak; tur 0: rota testinin `dogrula` factory mock'u (kapsam dışı, Opus B'ye atadı) 11 testi kırdı → kısmi mock |
| `wf_49cbbcb2` (B) | 4 | ≈ 1,10 M | ≈ 41 dk | 0 | Düşük ×4: `adBos` metni "en az 2 karakter" (şema min 1); e2e yerel metin kopyası (zod zinciri — kanıtlı); `staff-import.ts` başlık yorumu bağımlılıkları; declare cast'leri 22P02. Opus: db reset + test db 129 / 6174, dört bekçi, mutasyon a-d KIRMIZI, e2e 1/1 |

## §5 Kapanış kapısı (Fable, 2026-09-22)

| Kapı | Sonuç |
|---|---|
| `supabase db reset` + `test db` | ✓ Dalga A: 128 / 6158 · Dalga B: **129 dosya / 6174 test PASS** (G84: 6150; +24: 112 +8, 124 +16); `95_g40` yeşil |
| `deno check */index.ts` | ✓ 0 (Dalga A: `manage-child` import şekil kontrolü) |
| `npm run build` · `npm run lint` | ✓ 0 hata (rolldown chunk uyarısı bilinen) |
| TAM vitest | ✓ TAM: **393 dosya / 7048 test** (G84: 390 / 6999; +30 Dalga A, +49 Dalga B), 101,9 s |
| `check:bundle` | ✓ 242,63 KB gzip (bütçe 260; G84: 242,56) |
| e2e | ✓ `ogrenci-ice-aktar` 2/2 + `personel-ice-aktar` 1/1 (3 passed, 14,4 s; teardown 3 okul) |
| Denetim bekçileri (B) | ✓ `tests/shared/audit-actions.test.ts`, `platform-audit-actions.test.ts` (`DENETIM_MIGRATION_EKI` → `20260923220000`), `audit-katalog-dokuman-paritesi.test.ts` (§7.2c dizesi), pgTAP 91/94 kardinalite 31 |
| Opus kapıları | A: pgTAP 41/41 (rollback), tsc/eslint 0, e2e ogrenci-ice-aktar 2/2, mutasyon a-d KIRMIZI · D-1: hedefli vitest 0 kırmızı, mutasyon ×2 KIRMIZI · B: db reset + test db 6174, tsc/eslint 0, 10 dosya / 114, build 0, e2e personel-ice-aktar 1/1, mutasyon a-d KIRMIZI |
| Sahiplik | A: Sonnet-A 8 · Sonnet-B 11 (+ D-1'de rota testi mock'u) · B: Sonnet-A 9 (teknik-mimari tek satır dâhil) · Sonnet-B 17; ortak yok; `features/children/import/**` B'de değişmedi |

## §6 Kapsam dışı / devirler

- **Kalan C6:** vasi satırları (mahkeme belgesi akışı), fotoğraf rızası/sağlık (rıza metni + kanal + IP), servis/aidat atamaları, veli portal daveti — envanter.
- **`import_staff` declare cast'leri** (`organization_id` uuid, `dry_run` boolean) sarılmamış → bozuk girdi ham 22P02 (istemci daima geçerli değer gönderir; düşük).
- **`STAFF_MEMBERS_METIN.iceAktar.hatalar.adBos`** "en az 2 karakter" derken şema `min(1)` — metin ya da şema hizalanır (düşük; sonraki sözlük süpürmesi).
- **e2e personel-ice-aktar yerel metin kopyası** — `messages.ts` zod'lu `@shared/staff-members`ı değer olarak ithal ettiğinden Playwright zinciri çözemiyor (`e2e-import-zinciri-bekcisi` kalıbı; G68 dersi).
- **Partili yazma hepsi-ya-hiç PARTİ başına** — 2 000 satırlık dosyada 2. parti düşerse ilk 500 yazılmış kalır; sonuç ekranı satır aralığını gösterir (bilinçli, K3).
- **Personel için parti yok** (500 tavan), personel kampüs/haftalık vardiya sütunu yok.

## §7 Dersler

1. **Kapsam dosya adları `ls`'ten — G79 dersi ikinci kez ihlal edildi ve üç tur + D-1'e (≈ 0,9 M) mal oldu:** plan yazarken her `Modify` satırı için `ls`/`test -f` zorunlu; var olmayan ad Sonnet'e "yeni dosya yarat" demektir.
2. **Kapsam dışı bekçi testleri plan aşamasında bulunur:** sabit/imza değiştiren her kalem için `grep -rn <sabit>` ile tüm test tüketicileri kapsama alınır (`IMPORT_DOSYA_TAVAN_BYTE`, `dosyayiAyristir` argümanı).
3. **Factory mock'lar tek-kaynak refactoring'ini kırar:** `vi.mock(path, () => ({...}))` yeni export'ları `undefined` yapar; `importOriginal`'lı kısmi mock kalıbı standart olmalı (D-1 tur 0).
4. **`children.location_id` NOT NULL + trigger:** sınıfsız çocuk çok kampüslü okulda trigger'la türetilemez — upsert CREATE dalı `location_id` almak zorundaydı (Opus keşfi; spec K4 bunu görmemişti).
5. **`save_staff_member` personel limitini uygulamaz** — limit yalnız davette (`create_invitation`); içe aktarma kendi sayımını yapar (Opus keşfi; plan "uyguluyorsa yeniden sayılmaz" diye açık bırakmıştı).
6. **Yükseltme protokolü işledi:** Opus üçüncü turda değişmeyen bulguyu "kartın kendi çelişkisi" diye yükseltti; Fable kapsamı düzeltip kullanıcı onayı aldı; D-1 tek koşuda kapandı.
