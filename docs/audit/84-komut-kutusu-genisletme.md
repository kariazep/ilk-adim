# 84 — G84 C5: Komut Kutusu Genişletmeleri (T1–T3) — Kapanış Raporu

**Tarih:** 2026-09-22 · **Yazan:** Fable 5.1 (şef) · **Plan:** `docs/superpowers/plans/2026-09-22-g84-komut-kutusu-genisletme.md` (`6fc0a225`) ·
**Üst belge:** envanter Rev. 2 §C5, G73 spec §5, rapor 74 §5 · **Dal:** `dev` (canlı `aa9b3fed`; yerel commit'ler, push YOK) ·
**Yöntem:** brainstorming (bounded; kullanıcı "T1–T3" + "sekme oturumu, kişiler dahil") → `fable-opus-sonnet` × 1 koşu (`wf_6b5ee2bb` kabul tur 1).

## §1 Özet

Okul kabuğu komut kutusu (⌘K/Ctrl+K) üç yönde genişledi. (T1) **Hızlı eylemler:** `QuickActions` düğmesiyle aynı katalog artık tek kaynak
(`hizli-eylemler-katalog.ts`); kutu boşken izinli eylemlerin hepsi listelenir, yazınca etiketle süzülür. (T2) **Sınıflar ve Duyurular:** sınıf adı →
`/classes/:id`; duyuru başlığı → `/announcements?duyuru=<id>` ve listede 3 saniyelik vurgu (personel kalıbı). (T3) **Son kullanılanlar:** kutu boşken
son 5 açılan satır; `sessionStorage`, kullanıcı+okul anahtarlı, kişiler dahil (kullanıcı kararı — sekme kapanınca silinir). Evrak araması yapılmadı
(çocuk kartı › Evrak sekmesi hedef); birleşik sunucu araması (T4) ertelendi. Migration yok.

## §2 Karar tablosu (plan §0)

| # | Kalem | Sonuç |
|---|---|---|
| K1 | Hızlı eylemler | `HIZLI_EYLEMLER` + `hizliEylemleriSuz` (tr küçük harf); `QuickActions` aynı katalog; bölüm sırası Son → Eylem → Sayfa → Öğrenci → Veli → Personel → Sınıf → Duyuru |
| K2 | Sınıflar | `fetchClasses` + `classKeys.list(orgId, kampus?)` (aynı veri şekli — paylaşım meşru), varyantlı ad süzgeci, alt etiket yaş grubu / yıl |
| K3 | Duyurular | `fetchAnnouncements(orgId, 50, kampus)`; `/announcements?duyuru=<id>` → `[searchParams]` efekti, `aria-current` 3 s, parametre silinir |
| K4 | Son kullanılanlar | `son-kullanilanlar.ts`: `ilkadim.komut.son.<userId>.<orgId>`, ≤ 5, tekilleştirme, try/catch; seçimde yazılır, boş sorguda gösterilir |
| K5 | Sözlük | `arama.bolum*`, `sinifAlt`, `duyuruAlt`, `yerTutucu` güncel |
| K6 | Kapsam dışı | T4 birleşik RPC · evrak/aidat araması · platform ⌘K · son kullanılanları silme düğmesi |

## §3 Commit tablosu

| Commit | Tip | İçerik |
|---|---|---|
| `6fc0a225` | docs | Plan |
| `c8cc18d4` | feat | Sonnet-A — katalog, son-kullanilanlar, mantık genişlemesi, `QuickActions`, sözlük + 3 test dosyası |
| `3b9a92c8` | feat | Sonnet-B — `komut-kutusu.tsx` sekiz bölüm, `announcements/index.tsx` `?duyuru=` vurgusu + testler + e2e |

| (bu belge) | docs | Rapor 84 · teknik-mimari §11.1 notu + §19 · envanter C5 · hafıza |

## §4 Koşu maliyeti

| Koşu | Ajan | Token | Süre | Tur | Not |
|---|---|---|---|---|---|
| `wf_6b5ee2bb` (A) | 7 | ≈ 1,12 M | ≈ 40 dk | 1 | Tur 0 ret: [yüksek, A] mutasyon (b) hayatta — `toLocaleLowerCase('tr')` → `toLowerCase()` katalog testini kırmıyordu ('İ' içeren sentetik eylem + 'izin' sorgusu testi eklendi) · [yüksek, B] yeni e2e yerelde KIRMIZI — Playwright strict-mode ihlali (`getByRole('button', { name: 'Yayınla' })` şablon kartındaki 'Yayınlanması' alt dizesiyle iki eşleşme → `exact: true`; 5 gömülü dize sözlüğe) · [orta, B] Enter testinin `can` mock'u `false`'a çevrilerek K1 sırası kaçırılmıştı → geri alındı, beklenti `/children/new` · [düşük, B] e2e'de yeni sözlük anahtarı ithali (derleme yarışı riski) · [düşük, A] giriş paketi +0,04 KB (messages.ts sözlüğü giriş paketinde; komut kutusu lazy). Tur 1 kabul; Opus mutasyon a-d KIRMIZI, taze build + e2e 3/3, 8 dosya / 122 test. |


## §5 Kapanış kapısı (Fable, 2026-09-22)

| Kapı | Sonuç |
|---|---|
| `npm run build` · `npm run lint` | ✓ 0 / 0 |
| TAM vitest | ✓ **390 dosya / 6999 test** (G83: 6973; +26, +2 dosya) |
| `check:bundle` | ✓ 242,56 / 260 KB (+0,04 KB — sözlük giriş paketinde) |
| e2e `komut-kutusu` | ✓ Opus yerelde `komut-kutusu` 3 passed (22,1 s; yeni G84 testi dahil — hızlı eylem, sınıf, son kullanılanlar, `?duyuru=` vurgusu uçtan uca) |
| pgTAP | değişmedi (migration yok) |
| Opus kapısı | tsc 0 · eslint src/tests/e2e 0 · 8 hedefli dosya 122/122 (design-guard, h1-parite-guard, e2e-import-zinciri-bekcisi dâhil) · build 744 ms · check:bundle 242,56 / 260 · e2e 3/3 · mutasyon (a) tavan, (b) tr küçük harf, (c) parent enabled, (d) parametre silme KIRMIZI · dosyalar geri yüklendi |
| Sahiplik | A 8 dosya · B 5 dosya; ortak yok; atanmamış yok; `features/*/api.ts`, `nav-items`, `use-locations` değişmedi |

## §6 Kapsam dışı / devirler

- **T4 birleşik sunucu araması** — bugün tuşlama başına 5 sorgu (300 ms gecikmeli, önbellekli); tek RPC (INVOKER, RLS'e uyan) talep gelince.
- **Evrak / aidat araması** — çocuk kartı sekmeleri hedef.
- **Son kullanılanlar sekme oturumuyla sınırlı** — kalıcı hafıza istenirse `localStorage` + kişi dışlama kararı yeniden açılır.
- **Test ortamı notu:** `apps/web/tests/**/*.test.ts` vitest `node` projesinde koşar (jsdom değil) — `son-kullanilanlar.test.ts` bellek-içi `Storage` sahtesi kullanır; plandaki "jsdom sessionStorage gerçek" varsayımı yanlıştı (Opus/Sonnet-A düzeltti).
- **Giriş paketi +0,04 KB** — `LAYOUT_METIN.arama` sözlüğü giriş paketinde; komut kutusu `React.lazy`. Bütçe 260 KB'nin 17,4 KB altında.

## §7 Dersler

1. **Türkçe küçük harf mutasyonu ancak 'İ/ı' içeren fikstürle ölür:** `toLocaleLowerCase('tr')` iddiası için testte U+0130 içeren etiket şart; ASCII etiketlerle `toLowerCase()` de geçer (sessiz-yeşil).
2. **Playwright `getByRole(name)` alt dize eşler:** 'Yayınla' ↔ 'Yayınlanması' gibi çakışmalarda `exact: true`; e2e fikstür adımları sözlükten okunur (gömülü dize yasağı e2e'de de).
3. **Yeni bölüm eklenince mevcut klavye testleri sırayı korumalı:** `can` mock'unu daraltarak testi geçirmek K1 sırası kapısını siler — Opus yakaladı.
4. **Test projesi (node/jsdom) plan aşamasında `vite.config.ts` DOM listesinden doğrulanır** — `sessionStorage` gibi tarayıcı API'leri için sahte gerekir.
5. Eşzamanlı Sonnet'ler için paylaşılan tipte opsiyonel alan (`bolumleriBirlestir` yeni girdiler `?? []`) derleme yarışını çözer — Opus bölmede uyguladı; kalıcı kalıp.
