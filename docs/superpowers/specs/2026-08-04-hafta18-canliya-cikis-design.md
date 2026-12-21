# Hafta 18 Tasarımı — Kendi Okulda Canlı (Aşama 15)

Onay: kullanıcı, 2026-08-04. Bağlayıcı çerçeve: teknik-mimari.md §14 W18, §20 (göç
planı — bu spec'le REVİZE edilir), §14.2 (MVP başarı ölçütü). Envanter girdisi:
eski uygulamanın tam Firestore envanteri bu oturumda çıkarıldı (24+3 koleksiyon,
isimli-veritabanı tuzağı, TCKN şifreleme, lansman-öncesi işaretler).

## Kullanıcı kararları (2026-08-04 — dördü de bağlayıcı)

1. **Temiz başlangıç:** yalnız aktif kayıtlar taşınacaktı → hacim sorusuyla birlikte
   **veri göçü TAMAMEN İPTAL** (aşağıda). Geçmiş işlem verisi (yoklama/rapor/aidat/
   kura/mesajlaşma/medya) TAŞINMAZ.
2. **Fotoğraflar taşınmaz** — storage göçü yok.
3. **Yalnız personel** hesapları düşünülecekti → göç iptaliyle fiilen: personel
   canlıda DAVET akışıyla kurulur (auth eşleme scripti yok).
4. **Gerçek hacim: neredeyse boş/demo** → YAGNI: **göç scripti YAZILMAZ.**

## 1) Veri göçü: YOK — sigorta: Firestore tam export'u

- Cutover öncesi 🔒 kullanıcı adımı: **Firestore tam export** (Firebase Console →
  Firestore → İçe/Dışa Aktar, ya da `gcloud firestore export` — isimli veritabanı
  `ai-studio-anaokulukaytveku-f012c523-bca8-4f38-b7b2-dd94cbac7640` AÇIKÇA seçilir;
  rehberli adım). Export çıktısı kalıcı arşivdir — "sessiz veri kaybı YASAK" ilkesi
  bu arşivle karşılanır; taşımama kararı SESSİZ değil, belgeli üründür.
- Okul verisi canlıda üretim akışlarıyla sıfırdan kurulur: kayıt → onboarding →
  sınıflar → personel davetleri → çocuk/veli girişleri. (Yan fayda: tüm üretim
  yolları gerçek kullanımla ilk günden doğrulanır.)
- TCKN/sağlık gibi hassas alanlar dahil hiçbir alan için kripto-geçiş yok.

## 2) Canlıya çıkış (deploy günü — Netlify kredisi gelince tek gün)

Sıra (hafızadaki deploy-günü kontrol listesi + bu spec):
1. Netlify kredisi eklendi (🔒) → `dev→main` merge (merge commit, mevcut politika)
   → Actions: saas-ci (kök tsconfig düzeltmesi dev'de — yeşil beklenir) + saas-deploy
   (build [VITE değişkenleri repo Variables'tan] → `supabase db push` [Aşama 13-14
   migration'ları prod'a] → `functions deploy` → Netlify).
2. Duman testi: canlı URL açılıyor, kayıt/giriş çalışıyor, health `{ok:true}`.
3. Panel adımları (🔒, rehberli): Supabase Auth **Site URL + Redirect URLs**
   (`https://anaokulu-yonetim.netlify.app` + localhost) → **Turnstile zorlaması**
   (secret key kullanıcıda) → **uptime monitor** (app URL + health; aralık ≥5 dk;
   "429≠down" notu) → **PITR** → **e-posta şablonları panele** (emails/README.md
   talimatı) → Sentry ilk-event + sourcemap doğrulaması.
4. **Gerçek okul kurulumu** (kullanıcı, panelden — üretim akışlarıyla).
5. §14.2 ölçütü başlar: 2 hafta kesintisiz gerçek kullanım.

Not: SMTP/domain AYRICA açık (kullanıcı erteledi) — davet e-postaları o güne dek
Supabase yerleşik servisiyle sınırlı; personel daveti panel-linki kopyalama yoluyla
da çalışır (mevcut davet ekranı linki gösterir).

## 3) Legacy takvimi

- Cutover'la eski uygulama (ilkadim.netlify.app) fiilen salt-okunur sayılır (yeni
  veri girişi yapılmaz — kullanıcı disiplini; teknik kilit YOK, YAGNI).
- **Söküm ölçütü (revize):** "canlıda 2 hafta sorunsuz kullanım + Firestore export
  arşivi alınmış" → **Firebase tam söküm PR'ı** ayrı iş olarak açılır (§20 listesi:
  kök `src/` Firestore katmanı, kök package.json Firebase bağımlılıkları,
  firebase.json/.firebaserc/firestore.rules/indexes/storage.rules,
  test/firestore.rules.test.ts, eski ci.yml) + ilkadim sitesinin kapatma kararı.
  Bu PR bu spec'in KAPSAMI DIŞINDA (ölçüt sağlanınca ayrı süreç).

## 4) Doküman güncellemeleri (bu aşamanın repo işi)

- §20: göç planı revizyonu — 7-adımın yerine "temiz başlangıç" kararı + export-
  sigortası + revize söküm ölçütü; envanterin kritik teknik notları (isimli
  veritabanı, TCKN şifreleme) arşiv-bilgisi olarak korunur.
- §19: karar satırları (2026-08-04): temiz başlangıç + göç scripti iptali (hacim:
  neredeyse boş) · fotoğraf/auth taşınmaz · söküm ölçütü revizyonu.
- §14 W18 satırı: revize içerik (deploy günü + elle kurulum + 2-hafta ölçütü).
- Deploy günü SONRASI ayrı doküman dokunuşu: W18 TAMAMLANDI işareti + §8.3 Site
  URL/Turnstile durum notları (deploy-günü kapanış commit'i).

## Kapsam dışı (YAGNI)

Göç scripti · dump/transform/load araçları · storage taşıma · auth eşleme · TCKN
kripto geçişi · eski uygulamaya teknik salt-okunur kilidi · staff/mesajlaşma/medya/
gider/gelişim-raporu koleksiyonlarının her türlü taşınması · Firebase söküm PR'ı
(ayrı iş, ölçüt sonrası).

## Kabul ölçütü

Deploy günü sonunda: canlı sitede gerçek okul kurulmuş, panel adımları tamam,
health izleniyor; §14.2'nin 2-haftalık saati işliyor.
