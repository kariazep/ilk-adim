# G88 — Orta Kalemler: İçe Aktarma Ekleri · Şube Dağıtımı Ekleri · Yıl Devri Ekleri (Envanter Rev. 2 C6/C7/C8) — Tasarım Spec'i

**Tarih:** 2026-09-23 · **Yol:** brainstorming **architectural** (üç mevcut alt sisteme ekler; 2 migration; yeni RPC'ler; öğretmen portalına yeni kart) ·
**Kaynak:** envanter Rev. 2 C6 kalanı (servis/aidat atamaları · veli daveti), C7 (G66 spec §6: öğretmen görünümü/salt-okunur taslak paylaşımı · taslak
karşılaştırma · zincir kardeş), C8 kalanı (G67 spec §6: eski yıl sınıf arşivi · aidat/borç etkileri). **Kullanıcı kararları (2026-09-23,
AskUserQuestion):** üç blok da içeride · aidat sütunu → **plan adı eşleşince faturalar üretilir** · devirde açık faturalar için **yalnız uyarı** · taslak
paylaşımı **Paylaş düğmesi + öğretmen portalı salt-okunur**. Dışarıda (önceki kararlar): vasi satırları, fotoğraf rızası/sağlık (KVKK — dosyadan
alınamaz), sürükle-bırak (G66 F6), devir geri alma (G67 K4), veli bildirimi/e-posta (A1).

---

## 0. Kararlar (K)

| # | Karar | Gerekçe |
|---|---|---|
| K1 | **İçe aktarma iki yeni isteğe bağlı sütun:** `servis` (güzergâh adı) ve `aidatPlani` (plan adı). Boş hücre = atama yok. Eşleşme org içinde, büyük/küçük harf ve Türkçe İ/ı duyarsız (`translate(lower(...))` — `admin_search_organizations` kalıbı), aktif güzergâh (`service_routes.active`) / aktif plan (`fee_plans.is_active`, `academic_year` = cari yıl); birden çok eşleşme ya da hiç eşleşme → satır hatası `gecersiz_servis` / `gecersiz_aidat_plani` (dry_run'da görünür, yazma engellenir — hepsi-ya-hiç korunur). | Ad tek anahtar; kullanıcı Excel'de ekrandaki adı yazar. |
| K2 | **Servis ataması** yazmada `children.service_route_id` doğrudan (yalnız YENİ çocuklar; `guncelle` modunda mevcut çocuğun güzergâhı DOKUNULMAZ — şablonda not). Kampüs: güzergâh `location_id` çocuğun `location_id`si ile aynı olmalı, değilse `gecersiz_servis`. | `assign_child_route` kuralı (transport/api.ts:271) aynen; G85 K1 "ad/soyad dokunulmaz" ilkesinin devamı. |
| K3 | **Aidat ataması = fatura üretimi:** sihirbazda tek "İlk vade tarihi" alanı (DatePicker, varsayılan bugün; `generate_invoices` `due_date` kuralı: ≤ bugün + 2 yıl). Yazmada, satırdaki plan için `public.generate_invoices(jsonb)` **iç çağrı** (`{organization_id, fee_plan_id, due_date, child_ids: [yeni çocuklar]}` — plan başına gruplanır; RPC `fees.manage` kapısını kendisi uygular: owner/admin/accounting; `ozellik_yok`/`abonelik_yok` istisnaları). Dry_run: `aidat_fatura` sayısı (plan eşleşen yeni satır sayısı) + `aidat_ozellik_kapali: boolean` (özellik kapalıysa yazma sırasında aidat sütunu YOK SAYILIR — satır hatası değil, uyarı; önizlemede "Aidat özelliği kapalı: plan sütunu atlanacak"). Mevcut çocuklara fatura ÜRETİLMEZ. | Kullanıcı kararı; `generate_invoices` tek fatura/çocuk/vade üretir — taksit takvimi kapsam dışı (Aidat ekranı). |
| K4 | **Veli toplu davet bağlantısı:** yazma sonucu `veliler: [{guardian_id, ad, email, portal: 'bagli' \| 'davet_var' \| 'davet_edilebilir' \| 'eposta_yok'}]` (yeni + bağlanan veliler) döner; sonuç adımında "Velilere davet bağlantısı üret" düğmesi → yeni RPC `create_parent_invitations_bulk(p_org uuid, p_guardian_ids uuid[]) returns jsonb` (`[{guardian_id, email, token \| null, hata \| null}]`; ≤ 200 id; her veli için `create_parent_invitation` ile AYNI kurallar — `zaten_bagli`/`davet_zaten_var`/`gecersiz_girdi` satır hatası olarak döner, istisna ATMAZ; `member.invite` kapısı; denetim `parent.invited_bulk` (entity organization, diff `{adet, hatali}`) — DÖRT bekçi). UI: bağlantı listesi (`${origin}/invite/${token}`), "Tümünü kopyala", Excel (ad · e-posta · bağlantı · durum). E-posta GÖNDERİLMEZ (A1). | Bağlantı kalıbı G83 "Daveti yenile" (panoya kopya) ile aynı; e-posta kanalı kapalı. |
| K5 | **Zincir kardeş:** `@shared/class-distribution` `aileAnahtari` yerine roster'a `guardianIds: string[]` (RPC `get_distribution_roster` + `get_rollover_roster` `family_key` → `guardian_ids` dizisi; `family_key` GERİYE UYUM için kalır); saf `aileBirimleri(cocuklar)` union-find: ortak veli paylaşan çocuklar aynı birim (A-B, B-C → {A,B,C}); `birimleriOlustur` bu birimleri kullanır. `DevirCocugu.familyKey` de aynı yolla (`@shared/yil-devri` `devirOner` motoru G66'yı çağırıyor). Kardeş kuralı KAPALIYKEN davranış değişmez. | G66 F4 tek-anahtar yaklaşımının açık boşluğu. |
| K6 | **Taslak paylaşımı:** `distributions.shared_at timestamptz null` (migration; rollback yorumu). Yönetici taslak listesinde "Öğretmenlerle paylaş"/"Paylaşımı kaldır" (DEFINER `share_distribution(p_org, p_id, p_paylas boolean)`; `lottery.manage`; yalnız `status='draft'`); öğretmen portalına 7. sekme **"Şube Taslakları"** (`get_shared_distributions(p_org)` DEFINER, rol teacher/owner/admin; `shared_at is not null and status='draft'`; her taslak: başlık, dönem, güncellenme, sınıf kartları [ad, kapasite, yerleşen sayısı] ve çocuk listesi [ad soyad, hedef sınıf]; öğretmenin kendi sınıfları (`class_teachers.user_id = auth.uid()`) vurgulu; salt-okunur). Uygulanınca (`status='applied'`) paylaşım listeden düşer. `distributions` RLS/grant DEĞİŞMEZ (okuma DEFINER). | Kullanıcı kararı; yeni RLS yok. |
| K7 | **Taslak karşılaştırma:** saf `taslaklariKarsilastir(a: DagitimSonucu, b: DagitimSonucu): { ayni: number; tasinan: {childId, aSinif, bSinif}[]; yalnizA: string[]; yalnizB: string[] }` (`@shared/class-distribution`); UI: taslak listesinde iki taslak seçimi (checkbox, en çok 2) → "Karşılaştır" → Dialog: özet (aynı N, taşınan M, yalnız A/B) + taşınan tablosu (çocuk, A sınıfı, B sınıfı). Salt-okunur; Excel yok. | Kullanıcı kararı; veri zaten istemcide (`result`). |
| K8 | **Eski yıl sınıf görünümü:** `/classes` listesinde yıl seçici (`Select`: cari yıl varsayılan · eğitim yılları listesi · "Tüm yıllar"); geçmiş yıl sınıfları "Geçmiş yıl" rozetiyle (Badge tone neutral) ve düzenleme düğmeleri gizli (salt-okunur); `fetchClasses` yıl parametresi (`academicYear?`); URL `?yil=`. Şema DEĞİŞMEZ; arşiv = görünüm. Sınıf seçicileri (çocuk formu, yoklama) cari yılı varsayar (mevcut davranış; dokunulmaz). | G67 F7 "silinmez/arşivlenmez" korunur; kalabalık liste sorunu çözülür. |
| K9 | **Devirde açık borç uyarısı:** `get_rollover_roster` `create or replace` — her çocuk satırına `acik_fatura_sayi int`, `acik_fatura_tutar numeric` (`invoices.status in ('pending','partial','overdue')`, `deleted_at is null`; partial'da kalan = amount − ödemeler). Önizleme adımında karar `mezun`/`ayrildi` olan çocuklar için özet: "N çocuğun toplam ₺T açık faturası var" + çocuk listesi (ad, tutar) + "Aidat ekranına git" (`/fees`) bağlantısı; devir faturalara DOKUNMAZ. | Kullanıcı kararı "yalnız uyarı". |
| K10 | Damgalar: A `20260924130000_g88_ice_aktarma_servis_aidat.sql` (import_children + roster guardian_ids + bulk davet + denetim kataloğu), B `20260924140000_g88_taslak_paylasim_devir_borc.sql` (`shared_at` + share/get RPC + rollover roster). pgTAP 129/130. CLAUDE.md damga kapanışta `20260924140000`. | Sıra. |
| K11 | Kapsam dışı: taksit takvimi içe aktarımı · mevcut çocuğa güzergâh/aidat güncelleme · veli e-posta gönderimi · öğretmenin taslağa yorum yazması · taslak paylaşımını veliye açma · sınıf silme/arşiv kolonu · devirde fatura iptali/aktarımı · G64 §8 vasi/rıza/sağlık. | YAGNI + önceki kararlar. |

## 1. Veri ve SQL

### 1.1 Migration A — `20260924130000_g88_ice_aktarma_servis_aidat.sql`
1. `import_children(p jsonb)` `create or replace` (`20260923210000` gövdesi + ekler): satır `child.servis_ref text|null`, `child.aidat_plani_ref text|null`;
   dry_run: `servis_ref` → org+kampüs aktif güzergâh eşleşmesi (0 ya da >1 → `gecersiz_servis`), `aidat_plani_ref` → aktif plan eşleşmesi cari yılda
   (0/>1 → `gecersiz_aidat_plani`); dönüş `aidat_fatura: int`, `aidat_ozellik_kapali: boolean` (mevcut `effective_features` kalıbı); yazma: yeni çocuk
   `service_route_id`; plan başına `perform public.generate_invoices(jsonb_build_object('organization_id', v_org, 'fee_plan_id', v_plan, 'due_date',
   p->>'aidat_vade', 'child_ids', v_ids))` — `p.aidat_vade` date (K3; eksikse ve plan satırı varsa `gecersiz_girdi`); özellik kapalıysa atlanır;
   `guncelle` modunda mevcut çocuk için iki alan YOK SAYILIR; yazma dönüşü `veliler` (K4) + `fatura_uretilen int`; denetim `child.imported` diff'ine
   `fatura_uretilen`, `servis_atanan`.
2. `get_distribution_roster` ve `get_rollover_roster` `create or replace`: çocuk satırına `guardian_ids uuid[]` (`array_agg(cg.guardian_id order by …)`);
   `family_key` kalır.
3. `create_parent_invitations_bulk(p_org, p_guardian_ids uuid[]) returns jsonb` (K4) — `member.invite` kapısı; abonelik kapısı; ≤ 200; her satır
   `create_parent_invitation` kurallarıyla (e-posta biçimi, `user_id` null, açık davet yok) — satır hatası döner; başarılılar tek denetim satırı
   `parent.invited_bulk`; `admin_audit_actions()` 32 anahtar; üçlü revoke + grant authenticated.
4. `packages/shared/src/audit-actions.ts` iki dizi + pgTAP 91/94 kardinalite + `platform-audit-actions.test.ts` `DENETIM_MIGRATION_EKI` + teknik-mimari
   §7.2c katalog dizesi (Fable) — DÖRT bekçi.

### 1.2 Migration B — `20260924140000_g88_taslak_paylasim_devir_borc.sql`
1. `alter table distributions add column shared_at timestamptz` (rollback: drop column).
2. `share_distribution(p_org uuid, p_id uuid, p_paylas boolean) returns jsonb` DEFINER (`lottery.manage`; taslak org'a ait ve `status='draft'`; `shared_at
   = case when p_paylas then now() else null end`; dönüş `{id, shared_at}`); denetim yazılmaz (taslak yönetimi zaten denetimsiz — G66 kararı).
3. `get_shared_distributions(p_org uuid) returns jsonb` DEFINER (rol teacher/owner/admin; `[{id, title, period, updated_at, shared_at, siniflar:
   [{class_id, name, capacity, yerlesen}], cocuklar: [{child_id, ad, class_id}], benim_siniflarim: [class_id]}]`; en çok 10, `shared_at desc`).
4. `get_rollover_roster` `create or replace` (aynı migration'da son hal): `acik_fatura_sayi`, `acik_fatura_tutar` (K9).
5. Revoke/grant; rollback yorumu.

### 1.3 pgTAP
- `129_g88_ice_aktarma_servis_aidat.sql` (plan ≥ 22): dry_run servis eşleşti/eşleşmedi/çift ad/başka kampüs (`gecersiz_servis`); aidat plan eşleşti (aidat_fatura
  sayısı)/eşleşmedi/pasif plan; özellik kapalı → `aidat_ozellik_kapali true` + yazmada fatura 0; yazma → `service_route_id` yazıldı, `invoices` +N (plan, vade,
  tutar), mevcut çocuk (`guncelle`) dokunulmadı; `veliler` dizisi (portal durumları); bulk davet: 2 başarılı + `zaten_bagli` + `eposta_yok` satırları, denetim
  `parent.invited_bulk` diff, teacher `yetkisiz`, 201 id `gecersiz_girdi`; roster `guardian_ids` uzunluğu; ACL anon.
- `130_g88_taslak_paylasim_devir_borc.sql` (plan ≥ 14): kolon var; `share_distribution` toggle + applied taslakta `gecersiz_girdi` + teacher `yetkisiz`;
  `get_shared_distributions` teacher görür (paylaşılmamış görmez; `benim_siniflarim` doğru), parent `yetkisiz`, org izolasyonu; roster `acik_fatura_*`
  (pending + partial kalan + overdue; paid/cancelled sayılmaz; silinmiş fatura sayılmaz); ACL.
- `91/94` kardinalite 32; `95_g40` değişmez (yeni tablo yok).

## 2. İstemci

### 2.1 İçe aktarma (Dalga A-B)
- `packages/shared/src/children-import-sabitler.ts` `IMPORT_ALANLAR` + `'servis'`, `'aidatPlani'` (sona); `children-import.ts` `importRowSchema` (iki isteğe bağlı
  string), `ImportRpcRow.child.servis_ref/aidat_plani_ref`, `importRowToRpc`, `ImportSatirKodu` + `gecersiz_servis`/`gecersiz_aidat_plani`,
  `ImportDenemeSonucu.aidat_fatura`/`aidat_ozellik_kapali`, `ImportYazmaSonucu.veliler`/`fatura_uretilen`, yeni `ImportVeliSatiri` tipi.
- `features/children/import/`: `sablon.ts` iki sütun + kurallar sayfası satırları; `ayristir.ts` başlık eşleme (`Servis`, `Aidat Planı`); `dogrula.ts`
  hata metinleri; `use-ice-aktar.ts` `aidatVade` state (yalnız plan sütunu doluysa görünür); `ice-aktar-sihirbazi.tsx` DatePicker "İlk vade tarihi";
  `onizleme-tablosu.tsx` servis/aidat sütunları + hata rozetleri; `sonuc-adimi.tsx` "N fatura üretildi", "M servis ataması" + **veli davet bölümü**
  (`VeliDavetBaglantilari`: liste, "Bağlantıları üret" → `createParentInvitationsBulk`, satır durumları, "Tümünü kopyala", Excel).
- `features/children/api.ts` `importChildren(..., {aidatVade})`; `features/guardians/api.ts` `createParentInvitationsBulk(orgId, ids)`; `features/audit/
  etiketler.ts` `parent.invited_bulk`; `children/messages.ts` metinler.
- e2e `ogrenci-ice-aktar.spec.ts` +1 blok: güzergâh + plan (fees özelliği açık fikstür) + davet bağlantıları (3. blok).

### 2.2 Şube dağıtımı (Dalga C)
- `@shared/class-distribution`: `DagitimCocuk.guardianIds: string[]` (+ `aileAnahtari` korunur, türetilmiş), `aileBirimleri`, `taslaklariKarsilastir`;
  `@shared/yil-devri` `DevirCocugu.guardianIds`.
- `features/distribution/api.ts` roster eşlemesi + `shareDistribution` + `fetchDistributionDrafts` `shared_at`; `components/taslak-listesi.tsx` Paylaş
  toggle + karşılaştırma seçimi + `TaslakKarsilastirDialog` (yeni); messages.
- Öğretmen portalı: `features/teacher-portal/components/sekme-cubugu.tsx` 7. sekme `taslaklar` (`Shuffle` ikonu), `sube-taslaklari-sekmesi.tsx` (yeni;
  `useQuery` `get_shared_distributions`; 4 durum; kendi sınıfları `Badge accent`); `routes/portal/teacher.tsx` sekme render; `teacher-portal/api.ts`
  `fetchSharedDistributions`; messages.
- e2e `sube-dagitimi.spec.ts` +1 blok (paylaş → öğretmen portalında görünür) ya da yeni `sube-taslak-paylasim.spec.ts`.

### 2.3 Sınıflar + devir (Dalga D)
- `/classes`: yıl `Select` (`useCariYil`, mevcut yıllar `fetchClasses` sonuçlarından türetilir; "Tüm yıllar"), geçmiş yıl rozet + düzenleme gizli;
  `fetchClasses(orgId, locationId?, academicYear?)`; `classes/messages.ts`; `tests/routes/classes-list.test.tsx`.
- Devir: `features/academic-year/api.ts` roster eşlemesi (`acikFaturaSayi/Tutar`), `use-devir.ts` özet hesaplama (karar mezun/ayrildi ∩ açık fatura),
  `tipler.ts` `OnizlemeAdimiProps.acikBorc?`, `onizleme-adimi.tsx` uyarı bloğu (`UyariKutusu` + liste + Link `/fees`), messages; `yil-devri.spec.ts` +assert
  (fatura fikstürü ile uyarı metni).

## 3. Test ve kabul (özet)
pgTAP 129 (≥ 22) + 130 (≥ 14) + 91/94 kardinalite 32 → 135 dosya PASS · vitest: shared (`children-import`, `class-distribution` union-find + karşılaştırma,
`yil-devri`), import (`sablon`/`ayristir`/`dogrula`/`use-ice-aktar`/rota), distribution (taslak listesi + dialog), teacher-portal (yeni sekme 4 durum),
classes-list (yıl süzgeci), academic-year (önizleme uyarısı), audit bekçileri, `e2e-import-zinciri-bekcisi` · e2e: `ogrenci-ice-aktar` (+1),
`sube-dagitimi` (+paylaşım), `yil-devri` (+uyarı), `veli-portal` (regresyon) · deno: EF `manage-child` `import` şekil kontrolü (`servis_ref`,
`aidat_plani_ref`, `aidat_vade`) · bundle ≤ 260.

## 4. Dalgalar
| Dalga | İçerik | Ajanlar |
|---|---|---|
| A | Migration A + pgTAP 129 + dört bekçi + `@shared/children-import*` + EF `manage-child` | Sonnet-A: SQL (import_children, roster guardian_ids, bulk davet, katalog) + pgTAP 129 + 91/94 · Sonnet-B: shared tipler/şema + EF + `audit-actions.ts` + bekçi testleri |
| B | İçe aktarma UI + davet bağlantıları + e2e | Sonnet-A: sablon/ayristir/dogrula/hook + testleri · Sonnet-B: sihirbaz/önizleme/sonuç + `VeliDavetBaglantilari` + guardians api + etiketler + rota testleri + e2e |
| C | Migration B + pgTAP 130 + zincir kardeş + paylaşım + karşılaştırma + öğretmen sekmesi | Sonnet-A: SQL + pgTAP + `@shared/class-distribution`/`yil-devri` + shared testleri · Sonnet-B: distribution api/taslak listesi/dialog + teacher portal sekme + testler + e2e |
| D | Sınıflar yıl görünümü + devir açık borç uyarısı | Sonnet-A: classes api/rota/messages/test · Sonnet-B: academic-year api/hook/tipler/önizleme/messages/testler + `yil-devri.spec` |

Her dalga: Opus kapısı (mutasyon + e2e taze build + EF değişince `docker restart supabase_edge_runtime_anaokulu`) → Fable kapıları → commit'ler. Kapanış:
rapor 88, teknik-mimari (§7.2 import/dağıtım/devir notları, §7.2c katalog, §11.1), CLAUDE.md damga `20260924140000`, envanter C6/C7/C8 ✅, hafıza.

## 5. Riskler
- `generate_invoices` iç çağrısı DEFINER içinden DEFINER: `auth.uid()`/`current_role` korunur (mark_bulletin_read emsali); `ozellik_yok` istisnası
  dry_run'da `aidat_ozellik_kapali` ile ÖNCEDEN yakalanır.
- Union-find roster büyüklüğü ≤ 500 çocuk — O(n·α) önemsiz.
- Öğretmen portalı yeni sekme: `SekmeCubugu` 7 sekme mobilde kaydırılabilir (mevcut `sekme-cubugu` bileşeni yatay kaydırma destekliyor mu — Sonnet-B okur;
  desteklemiyorsa kart ilk ekranda "Daha" menüsüne değil, çubuğa `overflow-x-auto` ile).
