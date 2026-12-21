# G93-D — Metin revizyonu: "siz"/hitapsız ton, sayfa açıklamaları, ad tutarlılığı, jargon, konuma bağlı ifadeler, hata/boş durum metinleri — Uygulama Planı

> **For agentic workers:** Yürütme yöntemi SABİT: `fable-opus-sonnet`. İki koşu: **D-1** (yüksek trafikli 24 sözlük) ve **D-2** (kalan 31 sözlük + platform). Yalnız `messages.ts` sözlükleri, `etiketler.ts` ve metin eşleyen testler/e2e locator'ları değişir; **bileşen kodu DEĞİŞMEZ** (tek istisna D-1 A0). Sonnet `npm run build` KOŞMAZ; `npx tsc --noEmit` + hedefli `npx vitest run`; e2e Fable kapısında. Commit Fable'ındır.

**Hedef (kullanıcı kararı D1, 2026-09-24):** arayüz cümleleri tek tipte — **"siz" ya da hitapsız (özne kurum/süreç)**; kurumsal, jargonsuz, konumdan bağımsız; her ana sayfada ≤ 80 karakterlik tek cümle açıklama; aynı şeyin tek adı (menü = başlık = bağlantı).

**Spec:** `docs/superpowers/specs/2026-09-24-g93-arayuz-cila-programi-design.md` §1.3 S5–S6, §1.5 M1–M5, §3 Dalga D. Ton kaynağı: hafıza `g49-nasil-calisir-metin-tonu` (özne kurum/süreç, hitapsız ya da SİZ; deyim/ünlem yok; ürün-içi terim yok).

## Ton kılavuzu (Sonnet her cümlede uygular)

| Kural | Önce | Sonra |
|---|---|---|
| Cümleler "siz" ya da hitapsız | "Yoklama almak için önce bir sınıf seç." | "Yoklama için önce bir sınıf seçin." |
| Hitapsız tercih (özne süreç) | "İlk öğrenciyi ekleyerek başla." | "İlk öğrenci eklendiğinde liste burada görünür." (boş durumda eylem düğmesi zaten var) |
| İyelik "-n/-ın" → "-nız/-ınız" | "Hesabına girişte…" · "Sınıflarının bugünkü durumu" | "Hesabınıza girişte…" · "Sınıflarınızın bugünkü durumu" |
| Yeterlik | "…görebilirsin" | "…görebilirsiniz" |
| Onay soruları | "…silmek istediğine emin misin?" | "…silinsin mi? Bu işlem geri alınamaz." |
| **Düğme/menü/sekme etiketleri DEĞİŞMEZ** | "Kaydet", "Öğrenci Ekle", "Tekrar dene" düğmesi | aynen (Türkçe arayüz geleneği: düğme emir kipi tekil) — **yalnız cümleler** dönüşür; ancak "Tekrar dene" bir cümle içindeyse "tekrar deneyin" |
| Birinci tekil başlıklar kalır | "Hesabım", "Belgelerim", "Taleplerim" | aynen |
| Konuma bağlı ifade yok | "soldan … seç", "sağdaki simgeye tıkla", "aşağıdan talep aç" | "Listeden … seçin", "satırdaki Düzenle simgesi", "Yeni talep düğmesiyle" |
| Ürün-içi terim (personel yüzeyi) | tebligat · tutanak · kilit · tören · salt-okunur · portal · dekont | eksik evrak yazısı · kura belgesi/kaydı · listeyi dondur(ma) · çekim · yalnızca görüntüleme · veli ekranı · ödeme belgesi (dekont) (ilk geçişte parantez, sonra "dekont") — **kamu kura sayfası** (`kura-public`) ve resmî belge metinleri hukuki terimi korur ("tutanak", "taahhüt") |
| Hata metni | "Bağlantıda bir sorun oldu." | Tekrar düğmesi varsa: "…yüklenemedi. Bağlantınızı kontrol edip tekrar deneyin." Yoksa: "…yüklenemedi. Sayfayı yenileyip tekrar deneyin." |
| Boş durum | "Henüz X yok" + "İlk X'i ekleyerek başla." | "Henüz X yok." + eylem düğmesi varsa açıklama **süreç odaklı** ("X eklendiğinde burada listelenir.") |
| Sayfa açıklaması | — | ≤ 80 karakter, tek cümle, ad tamlaması ya da hitapsız fiil; ürün-içi terim yok |
| Yazım | "Gider-Gider" · "e-posta/E-posta" karışık | "Gelir-Gider" · "e-posta" (cümle içi) / "E-posta" (etiket başı) |

**Değişmeyen sözlük alanları:** `belgeAdi`, `logHedef`, `ariaLabel`/`Aria` anahtarları (ekran okuyucu metni de "siz"e çevrilir ama anahtar adı sabit), enum etiket haritaları (`FEE_STATUS_LABEL` vb.), e-posta şablon paritesi olan anahtarlar (`emails-sablon-paritesi.test.ts` — bu test kırmızıya düşerse metin `emails/` şablonlarıyla birlikte değişir; şablon dizini Sonnet'e atanır).

## Küresel Kısıtlar

- Yalnız `messages.ts` / `etiketler.ts` / `emails/**` / testler / e2e spec'leri; `.tsx` dosyaları DEĞİŞMEZ (D-1 A0 hariç).
- Anahtar adları ve fonksiyon imzaları (`(n: number) => string`) DEĞİŞMEZ; yalnız dize değerleri.
- Her değişen literal için `grep -rn "<eski metin>" apps/web/tests apps/web/e2e` koşulur, eşleşen test/locator güncellenir (e2e locator kuralı: kapsayıcı/`exact`, çıplak `getByText` yasak — hafıza `e2e-locator-kapsam`).
- Bekçiler yeşil kalır: `h1-parite-guard`, `nav-items-ozet`, `emails-sablon-paritesi`, `platform-sabit-sql-paritesi`, `tebligat-metni`, `turkce-yerel-guard`.
- Commit'leri Fable atar.

## İnceleme Odağı

1. **Menü etiketi = sayfa H1** kuralı bozulmaz: nav etiketleri (`components/layout/messages.ts` `NAV_METIN`) değişirse aynı koşuda ilgili `baslik` da değişir → `nav-items-ozet`/`h1-parite` testleri.
2. **E-posta şablon paritesi:** `emails/` ile eşlenen anahtarlar (`emails-sablon-paritesi.test.ts`) → değişen anahtar şablonla birlikte.
3. **Tebligat/resmî yazı metinleri (hukuki):** `documents.tebligat`, `official-letter.belge`, `registration-forms` sözleşme maddeleri "siz" zaten; dokunulmaz (test `tebligat-metni.test.ts`).
4. **Uzunluk:** düğme etiketleri kısa kalır (değişmiyor); açıklamalar ≤ 80 karakter → D-1 A1 testi (tarama `pageDesc` + birim: `messages.ts` `sayfa.aciklama` ≤ 80).
5. **Fonksiyonlu metinler** (`(ad) => …`): parametre sırası/imza korunur; örnek çıktı testlerde güncellenir.

---

# KOŞU D-1 — Yüksek trafikli sözlükler (24 dosya) + sayfa açıklamaları

> **Durum 2026-09-24:** KAPANDI — koşu `wf_ad6e95d8-89e` üç turda `yukseltildi`; tek kalan yüksek bulgu Fable'ın plan hatasıydı: A1 tablosundaki `/reports/analytics` (`analytics`), `/ozet/ogretmen` ve `/ozet/veli` (`summaries`) açıklamaları D-2 sözlüklerindeydi ve D-1'de yasaklıydı. Fable kararı: bölümleme düzeltmesi — bu 3 açıklama D-2'ye devredildi (ölçüt değişmedi, yalnız koşu ataması); Sonnet işi kabul edildi ve Fable kapısından geçirildi. **D-2 devirleri:** (1) 3 açıklama + `sayfa-aciklama-uzunlugu.test.ts` 25 anahtara genişler; (2) `MFA_METIN.kodEkrani.baslik` 'Kimliğini Doğrula' → 'Kimliğinizi Doğrulayın', `kurtarmaKodlari.baslik` 'Kurtarma Kodların' → 'Kurtarma Kodlarınız' + 4 platform e2e spec'i (platform-duyuru-realtime, platform-export, platform-sistem-egilim, platform-mfa-yeniden-kurulum) sabit dizeleri; (3) `features/shared/messages.ts` `HIZ_SINIRI_METIN` '… tekrar dene.' → 'tekrar deneyin.'; (4) 7 rota `PageContainer description` geçmiyor (dashboard, children/index, classes/index, attendance/index, attendance/history, reports/new, announcements/index) → Dalga E bağlar; (5) kabul 3 grep'i `apps/web/src/features` + `apps/web/src/routes` (dev/showcase hariç) ile daraltıldı — `/dev/showcase` 'Soldan aç' Sheet örneği istisna.

## Bölümleme (Opus için öneri)

| Sahip | Sözlükler |
|---|---|
| **Sonnet-A** | `components/layout/messages.ts` (NAV/LAYOUT), `features/{auth,dashboard,children,classes,attendance,attendance-alerts,reports,announcements,calendar,messages,health,documents}/messages.ts` (12) + bu sözlükleri eşleyen testler (`tests/**`, `e2e/**`) |
| **Sonnet-B** | `features/{fees,finance,reminders,guardians,staff,staff-members,leave,transport,teacher-portal,parent-portal,settings,mfa,support,subscription,onboarding}/messages.ts` (15) + eşleyen testler/e2e; `apps/web/src/routes/dashboard.tsx` (A0 — tek kod istisnası) |

Kesişim yok (sözlük başına tek sahip; test dosyası iki sözlüğü de eşliyorsa Opus tek sahibe verir ve diğerine "engeller" alanında bildirir).

## Görev A0: Boş listede işlevsiz düğme (Sonnet-B, tek kod istisnası)

- [ ] `src/routes/dashboard.tsx:388` "Son Duyurular" `CardFooter` "Tümünü Gör" yalnız `duyurular.length > 0` iken render edilir; `tests/routes/dashboard.test.tsx`'e "boşken Tümünü Gör yok" testi. `npx vitest run tests/routes/dashboard.test.tsx` yeşil.

## Görev A1: Sayfa açıklamaları (Sonnet-A ve Sonnet-B, kendi sözlüklerinde)

Her ana rota `PageContainer description` alır ya da mevcut açıklama yenilenir. **Metinler aşağıda verilmiştir; Sonnet birebir kullanır** (anahtar: sözlükte sayfa bloğuna `aciklama`; route dosyası zaten `description={…}` geçiyorsa anahtar mevcut, yalnız değer değişir; geçmiyorsa **route dosyasına DOKUNULMAZ** — eksik `description` prop'u Dalga E'de tek satırla bağlanır, Sonnet raporun `engeller` alanına dosya adını yazar):

| Rota | Sözlük anahtarı | Açıklama (≤ 80) |
|---|---|---|
| `/` | `dashboard.aciklama` (yeni) | Bugünün özeti: dikkat gerektiren işler, yoklama ve aidat durumu. |
| `/children` | `children.liste.aciklama` (yeni) | Kayıtlı öğrenciler; ad, sınıf ve duruma göre süzülebilir. |
| `/classes` | `classes.liste.aciklama` (yeni) | Eğitim yılına göre sınıflar, kapasite ve öğretmen ataması. |
| `/attendance` | `attendance.aciklama` (yeni) | Seçilen sınıfın günlük yoklaması; mazeret onayları üstte. |
| `/attendance/history` | `attendance.gecmisSayfa.aciklama` (yeni) | Geçmiş günlerin yoklama kayıtları, sınıf ve tarihe göre. |
| `/attendance/alerts` | mevcut | Devamsızlık uyarılarının onayı, gönderimi ve geçmişi. |
| `/reports/new` | `reports.aciklama` (yeni) | Sınıf için günlük rapor; taslak kaydedilir, yayınlanınca veliye görünür. |
| `/reports/analytics` | mevcut (118 → ≤ 80) | Yoklama, öğrenci hareketi, iletişim ve finans verileri; dönem ve kampüse göre. |
| `/announcements` | `announcements.liste.aciklama` (yeni) | Okul duyuruları: yayınlama, yazdırma ve okunma takibi. |
| `/messages` | mevcut | Okul genelindeki öğretmen–veli yazışmalarının yalnızca görüntülenebilen listesi. |
| `/calendar` | mevcut | Okul etkinlikleri ve MEB resmî takvimi. |
| `/fees` | `fees.faturalar.aciklama` (yeni) | Faturalar, tahsilatlar ve geciken ödemeler. |
| `/fees/plans` | `fees.planlar.aciklama` (yeni) | Eğitim yılına göre aidat planları ve tutarları. |
| `/fees/receipts` | `fees.kuyruk.aciklama` (yeni) | Velilerin yüklediği ödeme belgelerinin onay kuyruğu. |
| `/finance/analytics` | mevcut (97 → ≤ 80) | Son 12 ayın aidat tahsilatı, diğer gelirler ve giderleri. |
| `/reminders/manual` | mevcut | Geciken aidatlar için hatırlatma metni hazırlama, kopyalama ve yazdırma. |
| `/staff` | mevcut | Okul personeli, vardiya planı ve bugün izinli olanlar. |
| `/leave` | mevcut | Personel izin talepleri ve onay durumu. |
| `/transport` | mevcut | Servis güzergâhları, şoförler ve öğrenci atamaları. |
| `/health` | mevcut | Öğrencilerin alerji, hastalık ve özel durum bilgileri. |
| `/documents` | mevcut | Kayıt evraklarının teslim durumu ve eksik evrak yazıları. |
| `/guardians` | `guardians.aciklama` (yeni) | Veli kayıtları, çocuk bağlantıları ve veli ekranı erişimi. |
| `/portal/teacher` | mevcut | Sınıfın velileriyle mesajlaşma, galeri, ilaç ve gelişim kayıtları. |
| `/ozet/ogretmen` · `/ozet/veli` | mevcut | Bugünün kadro, katılım ve rapor durumu. · Cari dönemin veli katılımı ve iletişim durumu. |

(Kura/başvuru/ön kayıt/şube dağıtımı/asistan/analitik-duyuru açıklamaları D-2'de: `lottery`, `distribution`, `assistant`.)

- [ ] **Test:** her sözlükte `aciklama` dizeleri için `tests/features/<feature>-messages.test.ts` (varsa mevcut dosyaya, yoksa `tests/features/sayfa-aciklama-uzunlugu.test.ts` ORTAK tek dosya — Sonnet-A oluşturur, Sonnet-B kendi sözlüklerini ekler → **ÇAKIŞMA**: bu dosyayı yalnız Sonnet-A yazar ve B'nin sözlüklerini de içerir; B yalnız değerleri sağlar): her `*.aciklama` sayfa açıklaması `length <= 80` ve `/\b(sen|sana|seni|senin)\b|sin\b|sın\b/` eşleşmez.

## Görev A2: Ton dönüşümü (her Sonnet kendi sözlüklerinde)

- [ ] Sözlüğü baştan sona oku; **cümle** olan her dizeyi ton kılavuzuna göre yeniden yaz (düğme/menü/sekme/etiket dizeleri hariç). Değişen her dize için `grep -rn` ile test/e2e eşleşmesini güncelle.
- [ ] Konuma bağlı 4 ifade: `reminders.taslak.bosAciklama` → "Hatırlatma hazırlamak için listeden geciken ödemesi olan bir öğrenci seçin." · `teacher-portal` sohbet boş durumu ("Soldan bir konuşma seç.") → "Başlamak için bir konuşma seçin." · `health.tablo.aciklama` ("sağdaki düzenle simgesine tıkla") → "Satırdaki Düzenle simgesi gıda kısıtlamalarını günceller." · `parent-portal.bilgilerim.duzeltmeYonlendirmesi` → "Bilgileriniz hatalıysa Yeni Talep ile düzeltme isteyebilirsiniz."
- [ ] Ad tutarlılığı: `dashboard.hizliBaglantilar` "Manuel Hatırlatma" → "Hatırlatmalar", "Gelir-Gider Analizi" → "Gelir-Gider"; `dashboard:256` "Gider-Gider Analizi ekranından" → "Gelir-Gider ekranından"; `lottery` (D-2) "Çekim ekranı" → "Kura". Kaynak: nav etiketi (`NAV_METIN.oge.*`) tek doğru ad.
- [ ] Hata metni kalıbı: `hata.aciklama` değerleri kalıba göre (tekrar düğmesi olan ekranlar: route dosyasında `tekrarDene` action'ı olanlar — Sonnet route dosyasını OKUR, değiştirmez).
- [ ] Jargon: `documents` "tebligat" (personel yüzeyi başlık/düğme: "Tebliğ Hazırla" → "Eksik Evrak Yazısı"; belge gövdesi hukuki metin DEĞİŞMEZ), `messages.merkez.aciklama` "salt-okunur" → "yalnızca görüntüleme", `parent-portal` "portal" → "veli ekranı" (başlık "Veli Bilgilendirme Portalı" eyebrow'u → "Veli Bilgilendirme"), `fees`/`parent-portal` "dekont" ilk geçişte "ödeme belgesi (dekont)".
- [ ] Kanıt: her sözlük için `grep -cE "\b(sen|sana|seni|senin)\b" <dosya>` → 0; `grep -cE "(bilirsin|malısın|melisin)\b" <dosya>` → 0; emir kipi kökleri yalnız düğme/menü anahtarlarında (Opus örneklem okur).

## Kabul Ölçütleri — D-1

1. 27 sözlükte `\b(sen|sana|seni|senin|kendin)\b` ve `(bilirsin|malısın|melisin)\b` → 0 (grep, yorum dışı).
2. Sayfa açıklaması testi (`sayfa-aciklama-uzunlugu.test.ts`) yeşil; tabloda listelenen anahtarlar mevcut ve değerleri birebir.
3. Konuma bağlı 4 ifade ve 3 ad tutarsızlığı + "Gider-Gider" → `grep -rn "soldan\|Soldan\|sağdaki düzenle\|aşağıdan düzeltme\|Manuel Hatırlatma\|Gelir-Gider Analizi\|Gider-Gider" apps/web/src` → 0 (yorum dışı).
4. `npx vitest run` (tam) yeşil; `tsc` 0; bekçiler (`h1-parite-guard`, `nav-items-ozet`, `emails-sablon-paritesi`, `tebligat-metni`, `turkce-yerel-guard`) yeşil.
5. `.tsx` diff yalnız `routes/dashboard.tsx` (A0) — `git diff --name-only | grep tsx` ≤ 1.
6. **Fable kapısı:** build/lint/vitest + e2e tam kapı (`db reset → test db → e2e`) + `ui:tara --w=1280` `pageDesc` ≤ 80 ve ana rotalarda dolu.

---

# KOŞU D-2 — Kalan sözlükler (31 dosya) + kura/başvuru/ön kayıt açıklamaları

> **Durum 2026-09-25:** KAPANDI (commit) — koşu `wf_f72fa9c9-982` üç turda `yukseltildi`: Sonnet'lerin 'tüm cümleler dönüştü' beyanı her turda Opus taramasıyla çürüdü (kalıntı 3-10 satır/tur). Gerçek envanter 28 sözlük (`notifications`/`communication` yok; `privacy/reveal-messages.ts` eklendi). Fable kararı: yeşil iş commit'lendi; kalıntılar **KOŞU D-3 (süpürme)** ile kapanır — Fable'ın heuristik tarama betiği (`apps/web/node_modules/.tarama/ikinci-tekil-tarama.py`, oturum-yerel) satır listesini üretir, tek Sonnet düzeltir, Opus aynı betiği koşar. D-3 listesi: `features/settings/ayar-dizini.ts` 12 satır (85,120,158,164,172,234,258,283,320,337,345,355 — sözlük açıklamalarının elle kopyası), `academic-year` 218-219, `attendance-alerts` 60,72, `children` 584, `dashboard` 202, `lottery` 1195,1236, `privacy` 215, `platform-duyuru` 101, `subscription` 15 (D-1 kalıntısı), `official-letter` 192 + `reminders` 106 (editör yer tutucusu), ve D-1 kalıntısı ölçmeyen negatif assert'ler `tests/routes/invite.test.tsx:199`, `login-turnstile.test.tsx:221`, `register-turnstile.test.tsx:211` (sözlük sabitine bağlanır).

| Sahip | Sözlükler |
|---|---|
| **Sonnet-A** | `features/{lottery,kura-public,prereg,distribution,academic-year,assistant,registration-forms,official-letter,privacy,legal,data-export,contacts,absence,bulletins,development,medication,media,summaries,locations}/messages.ts` (19) + eşleyen testler/e2e |
| **Sonnet-B** | `features/{platform-admin,platform-duyuru,support-session,drivers,analytics,notifications?,shared}/messages.ts`, `features/audit/etiketler.ts`, `components/ui/messages.ts`, `emails/**` (parite gerektiren anahtarlar) + eşleyen testler/e2e (12) |

Açıklamalar (Sonnet-A): `/lottery/applications` "Kura dönemine ait başvurular; ekleme, düzenleme ve öncelik bilgileri." · `/lottery/draw` "Kura dönemi tanımı, listeyi dondurma ve çekim adımları." · `/lottery/results` "Çekim sonuçları: asil, yedek ve kayda dönüştürme." · `/lottery/prereg` "Halka açık ön kayıt formundan gelen başvuruların değerlendirmesi." · `/branches` "Öğrencilerin sınıflara dengeli dağıtımı için öneri ve uygulama." · `/assistant` "Duyuru taslağı, veli mesajı ve gözlem notu için yapay zekâ yardımı." **Kamu sayfaları (`kura-public`, `prereg`) zaten "siz"; yalnız tutarlılık denetimi.** Platform paneli (`platform-admin`) operatör yüzeyi — aynı kural (siz/hitapsız), öncelik düşük ama kapsam içi.

Kabul: D-1 ile aynı ölçütler (grep 0, testler yeşil, `.tsx` diff 0) + `emails-sablon-paritesi`/`platform-sabit-sql-paritesi` yeşil + tam e2e kapısı.
