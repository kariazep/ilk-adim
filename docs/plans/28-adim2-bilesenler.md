# 28 · G28 Adım 2 — Temel bileşenler planı (ONAYLI)

**Tarih:** 2026-08-18 · **Dal:** `feat/g28-tasarim-uygulama` (Adım 1+1.5 üstüne, uç `9991002` + plan eki `e3fa0b3`)
**Görev kartı:** `docs/gorev-kartlari/G28-tasarim-uygulama.md` (SIRA 2) · **Kaynak:** `docs/audit/10-tasarim-denetimi.md` + `docs/plans/28-token-katmani.md`

**Kullanıcı kararları (2026-08-18):**
1. Adım 2 planı ONAYLI — iki cephe sırayla.
2. **Stat'a `action` yuvası EKLENİR** (isteğe bağlı; yuva boşken görünüm değişmez; Adım 4 sağlık/evrak
   tekleştirmesinin zemini — denetim §2.2).
3. **Gölge tonu çam türevine geçer** — `--shadow-*` alfaları eski mürekkep `rgb(22 36 28)` yerine
   çam ailesinden çok düşük doygunluklu koyu tabana türetilir; algı farkı minimal, ölçüm raporlanır.
   Koyu tema gölgeleri (saf siyah, G17) DEĞİŞMEZ.

## Cephe 1 — Kalite tabanı + kimlik rötuşları (mevcut bileşenler)

| # | İş | Dosya | Not |
|---|---|---|---|
| 1 | SekmeCubugu odak halkası | `ui/sekme-cubugu.tsx` | kanonik `focus-visible:outline-2 …outline-natural-accent` dizesi; 3 tüketici (teacher-portal, announcements, transport) otomatik düzelir |
| 2 | 44px dokunma hedefleri | `ui/dropdown-menu.tsx` (h-9→h-11) · `ui/dialog.tsx`+`ui/sheet.tsx` kapatma (size-8→size-11) · `ui/tabs.tsx` TabsTrigger + `features/settings/components/settings-tabs.tsx` (h-8→h-11) | segment kutusu büyür — bilinçli; Button `sm` bileşende KALIR (tüketici değişimi Adım 4) |
| 3 | Stat: büyük sayı `tabular-mono` + `action` yuvası | `ui/stat.tsx` | tabular-mono'nun İLK gerçek kullanımı; action isteğe bağlı ReactNode |
| 4 | Rozet biçim birliği | `ui/badge.tsx` + `ui/class-badge.tsx` + `ui/role-badge.tsx` | üçünde birebir kopya biçim dizesi tek kaynağa; görünüm AYNI |
| 5 | Toast kapatma odak halkası | `ui/toast.tsx` | sonner `classNames.closeButton` |
| 6 | Gölge tonu çam türevi | `app.css` `--shadow-card/-card-hover/-popover` (açık tema) | karar md.3; koyu gölgeler DEĞİŞMEZ |
| 7 | Devir borcu: cream/hover hex çapası | `apps/web/tests/tokens.test.ts` | Adım 1.5 devri — ton koruması (`#F7F2E8`/`#F3EDE0` @theme sabitleri) |

Checkbox/Radio 20px görsel kutu KALIR (tıklama alanını Label büyütür — rapora not).

## Cephe 2 — Üç imza bileşeni (yeni; ekran bağlama Adım 4'te, bu adımda yalnız showcase)

| # | Bileşen | Dosya | İçerik |
|---|---|---|---|
| 8 | Adım-patikası (B imzası) | `ui/adim-patikasi.tsx` (YENİ) | ●──●──◐──○ ilerleme şeridi; `path-done/next/idle/info` token'ları; adım etiketi + durum; erişilebilir (liste semantiği + görünür durum metni); reduced-motion saygılı; forwardRef + cn kalıbı |
| 9 | Mühür-rozet (A imzası) | `ui/muhur-rozet.tsx` (YENİ, AYRI dosya — bundle gerekçesi) | ⟨ÖDENDİ⟩ damga: hafif dönük, çift çizgili çerçeve; Badge'in 5-tone sözleşmesi AYNEN (tone zorunlu, genişletilmez), yalnız biçim farklı; kullanılmadıkça entry'ye girmez |
| 10 | Dolu-blok yoklama (C imzası) | `ui/attendance-toggle.tsx` | seçili durum DOLU `attendance-*` zemin + `natural-on-accent` etiket; hedef ≥48px (h-12); API/davranış/4-değer sözleşmesi DEĞİŞMEZ; yoklama ekranı görünümü otomatik alır; canlı sayaç Adım 4 |

Her yeni/değişen bileşen showcase'te tüm durumlarıyla sergilenir (`routes/dev/showcase/` bölüm sözleşmesi).

## Kalite kapıları (hepsi zorunlu)

- [ ] Odak halkası: her odaklanabilir yeni/değişen öğede görünür
- [ ] 44px (imza yoklamada 48px) dokunma hedefleri
- [ ] AA: dolu-blok seçili durumlar + damga çerçeve/metin + patika durum metinleri — kontrast.test.ts'e kapılar
- [ ] İki temada aynı kalite (token-tabanlı; koyu ölçümler kanıtlı)
- [ ] prefers-reduced-motion: patika/damga animasyonsuz düşer
- [ ] `npm run build` + lint + vitest yeşil; design-guard yeşil
- [ ] Bundle: her kart sonrası `check:bundle` — boşluk 0.44 KB; MANİDAR artışta DUR
- [ ] Kapanışta Playwright ile showcase görüntüleri (açık+koyu) kullanıcıya sunulur
- [ ] teknik-mimari.md §9 ilgili bölümler güncel

## Yapma

- İş mantığı/davranış/API kırılması YOK (Stat `action` eklemesi geriye-uyumlu tek istisna).
- Ekran/rota/feature bağlama YOK (Adım 4) — AttendanceToggle ve SettingsTabs zaten bileşen katmanı, istisna değil.
- Sekme DİLİ tekleştirmesi YOK (G10 çok-iş #2, ayrı görev) — yalnız yükseklik/odak düzeltilir.
- Badge 5-tone kilidi AÇILMAZ; kategori/kimlik etiketi semantic tone ALMAZ.
- Yeni npm paketi YOK. `--text-*`/`--radius-*`/boşluk token'ları DEĞİŞMEZ.
- Button `sm` ekseni ve tüketicileri DEĞİŞMEZ (Adım 4).
