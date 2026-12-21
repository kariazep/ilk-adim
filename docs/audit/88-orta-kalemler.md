# Rapor 88 — Orta Kalemler: İçe Aktarma Ekleri · Şube Dağıtımı Ekleri · Yıl Devri Ekleri (Envanter Rev. 2 C6/C7/C8)

**Tarih:** 2026-09-23 · **Spec:** `docs/superpowers/specs/2026-09-23-g88-orta-kalemler-design.md` (`a5968251`) · **Plan:**
`docs/superpowers/plans/2026-09-23-g88-orta-kalemler.md` (`f5d894f7`) · **Koşular:** A `wf_fc58fe96` (tur 0) · B `wf_bcfbfe80` (tur 1) · C `wf_d374c7be` (tur 0) · D `wf_0d16c6dd` (tur 0) · **Sonuç:** KAPANDI (yerel commit'ler, push YOK)

## §1 Özet

Envanter C6 kalanı, C7 ve C8 kalanı kapandı. **İçe aktarma:** şablona "Servis" ve "Aidat Planı" sütunları — ad eşleşmesi (aktif güzergâh aynı kampüs, aktif plan cari yıl), plan eşleşince `generate_invoices` ile tek vadeli fatura (sihirbazda "İlk vade tarihi"; aidat özelliği kapalıysa atlanır), yeni çocuğa güzergâh; sonuç adımında **velilere toplu davet bağlantıları** (`create_parent_invitations_bulk`, denetim `parent.invited_bulk`; e-posta gönderilmez — kopyala/Excel). **Şube dağıtımı:** zincir kardeş (roster `guardian_ids` + union-find `aileBirimleri`), taslağı öğretmenlerle paylaşma (`distributions.shared_at`, iki DEFINER RPC, öğretmen portalı "Şube Taslakları" sekmesi — salt-okunur, kendi sınıfları işaretli), iki taslağı karşılaştırma. **Yıl devri:** `/classes` yıl seçici (cari varsayılan, geçmiş yıl rozeti + salt-okunur; şema değişmedi) ve devir önizlemesinde mezun/ayrılan çocukların açık borç uyarısı (devir faturalara dokunmaz). 

## §2 Kapsam ve kararlar

| # | Kalem | Sonuç |
|---|---|---|
| T1 | İçe aktarma: servis + aidat sütunları | `import_children` `servis_ref`/`aidat_plani_ref` (ad eşleşmesi; `gecersiz_servis`/`gecersiz_aidat_plani`); `aidat_vade` (dry_run'da da zorunlu — istemci `effectiveAidatVade` fallback); `aidat_ozellik_kapali` uyarısı; yazmada `service_route_id` + `generate_invoices` iç çağrısı; `guncelle` modunda mevcut çocuk dokunulmaz; şablon 18 sütun, iki yeni sütun opsiyonel (eski dosyalar çalışır); önizleme sütunları + fatura özeti; sonuç sayaçları |
| T2 | Veli toplu davet bağlantıları | yazma dönüşü `veliler [{guardian_id, ad, email, portal}]`; `create_parent_invitations_bulk` (`member.invite`, ≤ 200, satır hataları, denetim `parent.invited_bulk` — dört bekçi, katalog 32); `VeliDavetBaglantilari` (yalnız `davet_edilebilir` id'leri; `/invite/<token>` kopyala; tümünü kopyala; Excel); e-posta yok (A1) |
| T3 | Zincir kardeş | roster RPC'leri `guardian_ids`; `@shared/class-distribution` `aileBirimleri` union-find (A-B, B-C → tek birim) + `birimleriOlustur`; `@shared/yil-devri` `guardianIds`; `family_key`/`aileAnahtari` geriye uyum için türetilmiş |
| T4 | Taslak paylaşımı + öğretmen sekmesi | `distributions.shared_at` + `share_distribution` (lottery.manage, yalnız draft) + `get_shared_distributions` (teacher/owner/admin; siniflar/cocuklar/benim_siniflarim); taslak listesinde Paylaş/Paylaşımı kaldır + "Paylaşıldı" rozeti; öğretmen portalı 8. sekme "Şube Taslakları" (salt-okunur, "Sınıfım" rozeti); e2e paylaşım bloğu |
| T5 | Taslak karşılaştırma | `taslaklariKarsilastir(a, b)` (ayni/tasinan/yalnizA/yalnizB) + `TaslakKarsilastirDialog` (en çok 2 seçim) |
| T6 | Sınıflar yıl görünümü | `fetchClasses(orgId, locationId?, academicYear?)` + `classKeys.list` üçüncü segment (kampüssüz 3 parça KALIR) + `classKeys.yillar`; `/classes` yıl `Select` (cari varsayılan, görülen yıllar, "Tüm yıllar" `'all'` sentineli, `?yil=`), geçmiş yıl kartında neutral rozet, geçmiş yılda "Sınıf Ekle"/`ClassFormDialog` yok (salt-okunur); şema değişmedi |
| T7 | Devirde açık borç uyarısı | `useDevir.acikBorc` (mezun/ayrildi ∩ `acikFaturaSayi > 0`; yoksa `undefined`) → önizlemede `UyariKutusu` warning + ad·tutar listesi + `/fees` bağlantısı; uygula engellenmez; e2e fikstürü `save_fee_plan` → `generate_invoices` |
| K | Kapsam dışı | taksit takvimi içe aktarımı · mevcut çocuğa güzergâh/aidat güncelleme · veli e-posta gönderimi · öğretmen yorumu · veliye taslak · sınıf arşiv kolonu · devirde fatura iptali · vasi/rıza/sağlık (KVKK) · sürükle-bırak (G66 F6) · devir geri alma (G67 K4) |

## §3 Commit'ler

| Commit | Tip | İçerik |
|---|---|---|
| `a5968251` | docs | Spec |
| `f5d894f7` | docs | Plan |
| `9b34d9db` | feat | Dalga A Sonnet-A — migration `20260924130000` `import_children` servis/aidat + roster `guardian_ids` + `create_parent_invitations_bulk` + katalog 32 + pgTAP 129 plan(57) + 91/94 |
| `e1c2d9eb` | feat | Dalga A Sonnet-B — `@shared/children-import` sözleşmesi + `audit-actions` + etiket + EF `manage-child` şekil kontrolü + bekçi testleri + teknik-mimari katalog dizesi (Fable) |
| `0dcb27da` | feat | Dalga B Sonnet-A — içe aktarma çekirdeği: 18 alan, `IMPORT_OPSIYONEL_ALANLAR`, vade kilidi, sözlük, testler |
| `3258c237` | feat | Dalga B Sonnet-B — sihirbaz vade/servis/aidat görünümü + `VeliDavetBaglantilari` + `createParentInvitationsBulk` + e2e (+ `veliler.spec` G80 düzeltmesi) |
| `66605339` | feat | Dalga C Sonnet-A — migration `20260924140000` `shared_at` + `share_distribution` + `get_shared_distributions` + roster açık borç + pgTAP 130 plan(26) + 129 devir (takvim bombası) + `@shared` union-find/karşılaştırma |
| `892390a7` | feat | Dalga C Sonnet-B — taslak paylaş/karşılaştır UI + öğretmen portalı "Şube Taslakları" sekmesi + roster eşlemeleri + testler + e2e |
| `e5dcd5c4` | feat | Dalga D Sonnet-A — `/classes` yıl görünümü (`fetchClasses` yıl süzgeci, `classKeys` üçüncü segment + `yillar`, Select + `?yil=`, geçmiş yıl rozeti + salt-okunur, `keepPreviousData`) + `iletisim.spec` `getByRole('main')` daraltması + testler |
| `6bd35f2d` | feat | Dalga D Sonnet-B — devir önizlemesinde açık borç uyarısı (`useDevir.acikBorc`, `UyariKutusu` + `/fees`) + testler + e2e `yil-devri` fatura fikstürü |

## §4 Koşular ve kapılar

| Koşu | Ajan | Token | Süre | Kabul turu | Notlar |
|---|---|---|---|---|---|
| `wf_fc58fe96` (A) | 4 | ≈ 0,87 M | ≈ 49 dk | 0 | Kabul tur 0. Opus kararı: `IMPORT_ALANLAR`/`ImportSatirKodu` ekleri Dalga B'ye (messages.ts `satisfies Record` eşlemeleri aynı dalgada); Sonnet-B üç test paralel-zamanlama kırmızısı (A'nın migration'ı diskteyken yeşil). Bulgular: [orta, A] 129 fikstürü `fee_plans.academic_year` '2026-2027' sabit — org ayarı yok, `cari_egitim_yili` now()'dan türer → 2027-08-01 sonrası kırmızı (Dalga C'de düzeltildi); [düşük] tek kampüslü servis dalı koşulmadı (Dalga C); katalog dizesi Fable. Opus: db reset + test db 134 / 6336, deno 0, mutasyon a/b/c/d KIRMIZI (d: edge runtime restart + curl 400) |
| `wf_bcfbfe80` (B) | 7 | ≈ 1,63 M | ≈ 56 dk | 1 | Tur 0 ret: [KRİTİK, A] önizleme (dry_run) aidat planlı her dosyada çöküyordu — Dalga A RPC'si `aidat_vade`yi dry_run'da da zorunlu kılıyor, plan metni 'dry_run'a eklenmez' demişti (Fable sözleşme boşluğu) → `effectiveAidatVade` (İstanbul bugün) fallback; [yüksek, A] fees özelliği kapalı okulda `aidat_vade_gerekli` kilidi çıkışsızdı → kilit yalnız özellik açıkken; [yüksek, B] `veliler.spec` satır 111 ham telefon beklentisi (G80 K8 maskeli görünüm) — spec G80'den beri kırmızıydı, hiçbir kapıda koşulmamıştı; [düşük, B] davet toast'ı hatalı satırları sayıyordu → düzeltildi (assert'siz — devir). Opus: 354/354 vitest, build 0, e2e ogrenci-ice-aktar 3/3 + veliler 1/1, mutasyon a-d KIRMIZI |
| `wf_d374c7be` (C) | 4 | ≈ 1,09 M | ≈ 42 dk | 0 | Kabul tur 0. Opus keşfi: `distributions.result/criteria` snake_case (`child_id/class_id`) — plan metnindeki camelCase yanlıştı, kartta düzeltildi. Düşük ×2: `karsilastirSinir` ölü anahtar (3. seçim sessizce kilitli), A/B rolleri liste sırasına göre. Opus: db reset + test db 135 / 6364, 24 dosya, build 0, e2e sube-dagitimi + yil-devri 3/3, mutasyon a/b/c/d/e KIRMIZI (e: 129 takvim bağımsızlığı) |
| `wf_0d16c6dd` (D) | 4 | ≈ 0,78 M | ≈ 37 dk | 0 | Kabul tur 0. Opus keşfi: `/classes` kartı yalnız `Link` — plan metnindeki "düzenle/sil düğmeleri" yerine kapı "Sınıf Ekle" + `ClassFormDialog` (kartta bağlayıcı yorum). Sonnet-A EK: `placeholderData: keepPreviousData` (cari yıl geç gelince queryKey kayıp iskelet dalı açık dialogu söküyordu — mevcut C1 testleri kırmızıydı; Opus mutasyonla doğruladı). Düşük ×4: bilinmeyen `?yil=` değerinde Select boş etiket; `classKeys.yillar` ≡ `list(…, 'yillar')` şekli; yıl değişiminde iskelet yerine eski liste; mutasyon a altında classes-list mock yüzünden yeşil. Opus: tam vitest 408 / 7332, build 0, e2e TÜM spec'ler 28/28 (iletisim 1/1 yeşil), mutasyon a/b/c KIRMIZI |

**Fable kapıları (son değerler):**

| Kapı | Sonuç |
|---|---|
| `supabase db reset` + `test db` | 135 dosya / 6364 test PASS (Dalga C sonrası; Dalga D `supabase/**` değişmedi — taze reset'te yeniden doğrulandı 2026-09-23). Not: e2e SONRASI aynı DB'de `104_g57_sql_borc_b` 2 test kırmızı (NULL-org denetim satırlarını sayıyor; e2e platform eylemleri satır bırakıyor) — durum bağımlı, kapı sırası `db reset` → `test db` → e2e |
| `npx -y deno@2.9.6 check` | 0 hata (Dalga A: `manage-child` şekil kontrolü; B–D'de EF değişmedi) |
| `npm run build` / `npm run lint` | 0 / 0 (her dalga; Dalga D 2026-09-23) |
| TAM vitest | 408 dosya / 7332 test yeşil (Dalga D; A 405/7227 → B 406/7273 → C 408/7313) |
| `check:bundle` | 243,11 KB gzip (bütçe 260; G87 sonrası 243,08 → +0,03) |
| e2e | TÜM spec'ler: 28/28 yeşil — Fable tam koşusu (Dalga D, taze build) 25/28 + `operasyon`/`saglik-kayit`/`platform-duyuru-realtime` aynı DB'de ikinci koşuda "strict mode: 2 öğe" (seed demo okuluna yazan spec'ler, kayıt ikilenmesi; Opus 40 dk önce aynı DB'de 28/28) → `db reset` sonrası 3/3 yeşil; Opus kapısı 28/28. `iletisim.spec` (G86'dan beri kırmızı) ve `veliler.spec` (G80'den beri kırmızı) bu pakette kapandı. Koşulmayan spec YOK |
| Bekçiler | denetim katalog dörtlüsü (`audit-actions.ts` iki dizi + pgTAP 91/94 kardinalite 32 + `platform-audit-actions.test.ts` `DENETIM_MIGRATION_EKI` `20260924130000` + teknik-mimari §7.2c dizesi `audit-katalog-dokuman-paritesi`) · `95_g40` grant paritesi (dört yeni fonksiyon üçlü revoke) · `ice-aktar-metin-paritesi` 18 alan · `e2e-import-zinciri-bekcisi` (messages.ts'e `@shared/fees` değer importu yok) · design-guard (ham buton/hex/`dark:` yok — Opus grep'i) · 129 fikstürü takvim bağımsız (`organization_settings` cari yıl; Opus mutasyon e) |
| Opus kapıları | A: db reset + test db 134 / 6336, tsc/eslint/deno 0, 5 test dosyası 67/67, mutasyon a/b/c/d KIRMIZI (tur 0) · B: tsc/eslint 0, 354/354 hedefli vitest, build 0, e2e ogrenci-ice-aktar 3/3 + veliler 1/1 (restart), mutasyon a-d KIRMIZI (tur 1) · C: db reset + test db 135 / 6364, tsc/eslint 0, 24 dosya / 364, build 0, e2e 3/3, mutasyon a-e KIRMIZI (tur 0) · D: tsc/eslint 0, 12 dosya / 243 + 8 dosya / 108, tam vitest 408 / 7332, build 0, e2e 28/28, mutasyon a/b/c KIRMIZI (tur 0) |
| Sahiplik | A: Sonnet-A 4 · Sonnet-B 6 (+ Fable teknik-mimari tek satır) · B: Sonnet-A 15 · Sonnet-B 10 · C: Sonnet-A 7 · Sonnet-B 17 · D: Sonnet-A 6 · Sonnet-B 9 |

## §5 Kapsam dışı / devirler

- **Kalan C paketleri:** G89 C9 aidat indirim/ek kalem + sunucu PDF → G90 C3 QR kiosk (kullanıcı sırası).
- **Vasi satırları / fotoğraf rızası / sağlık** dosyadan alınmaz (KVKK kararı); **sürükle-bırak** (G66 F6) ve **devir geri alma** (G67 K4) kapalı.
- **Davet toast'ı** yalnız üretilen bağlantıları sayar — assert'siz (Opus düşük; mutasyon hayatta).
- **Taksit takvimi içe aktarımı** yok (tek vade); mevcut çocuğa güzergâh/aidat güncelleme yok.
- **Dalga D düşük devirler:** bilinmeyen `?yil=` değerinde yıl seçicisi boş etiketle render (liste/kapı doğru); `classKeys.yillar` ile `classKeys.list(…, 'yillar')` aynı dizi (gerçek çakışma imkânsız, test başlığı yanıltıcı); yıl/kampüs değişiminde eski liste kısa süre kalır (`keepPreviousData`); route testleri `fetchClasses`ı mock'ladığı için yıl süzgeci yalnız api testiyle korunur.
- **Dalga C düşük devirler:** `karsilastirSinir` ölü anahtar (3. seçim sessizce kilitli); karşılaştırmada A/B rolleri tıklama sırası değil liste sırası.
- **Sınıflar geçmiş yıl görünümü** yalnız liste; sınıf detayı geçmiş yılda salt-okunur DEĞİL (ayrı iş).

## §6 Dersler

1. **Dry_run/yazma sözleşmesi RPC'den okunur:** plan 'vade dry_run'a eklenmez' derken Dalga A RPC'si dry_run'da da zorunlu kılmıştı; Opus e2e'de yakaladı (önizleme çöküyordu). Kural: bir RPC'nin dry_run ve yazma girdi kuralları planda AYNI tabloda yazılır; istemci kartı RPC gövdesine bakmadan 'eklenmez' diyemez.
2. **Hiç koşulmayan e2e spec'i sahte güven:** `veliler.spec` G80'den (2026-09-22) beri kırmızıydı; hiçbir kapı listesinde yoktu. Kural: Fable kapısı her dalgada TÜM e2e spec'lerini ya da en azından değişen özelliğe komşu tüm spec'leri koşar; rapor 'e2e N/N' derken hangi spec'lerin koşulmadığını yazar.
3. **Yeni RPC alanı → istemci `satisfies Record` eşlemeleri:** `IMPORT_ALANLAR`/`ImportSatirKodu` ekleri messages.ts ile AYNI dalgada gelmeli; Opus Dalga A'da erteledi (tsc kırılırdı). Plan: shared sabit + sözlük tek karta.
4. **pgTAP fikstürü takvim bombası:** `fee_plans.academic_year` sabit '2026-2027' + `organization_settings` yokken `cari_egitim_yili(now())` → 2027-08-01 sonrası kırmızı; fikstürde cari yıl satırı ya da türetilmiş yıl (Opus orta).
5. **RPC jsonb şeklini disk kanıtıyla yaz:** plan `result.yerlesen` için camelCase (`childId/classId`) yazmıştı, gerçek şekil snake_case; Opus kartta düzeltti (`saveDistribution` gövdesi kanıt). Plan yazarken jsonb şekli migration/`api.ts` satırından kopyalanır, hafızadan yazılmaz.
6. **Kapı seçicisi ürün yüzeyine göre yazılır:** plan `/classes` için "düzenle/sil düğmeleri gizli" demişti, ekranda kart yalnız `Link` — gerçek yazma yüzeyi "Sınıf Ekle" + `ClassFormDialog`; Opus kartta düzeltti. Kural: salt-okunur kapısı planlanırken hedef ekranın yazma eylemleri `grep`/okuma ile listelenir, hafızadan yazılmaz. Ayrıca: türetilmiş queryKey (cari yıl ayarına bağlı) geç gelen veriyle kayınca iskelet dalı açık dialogu söker — `keepPreviousData` bilinçli kalıp.
