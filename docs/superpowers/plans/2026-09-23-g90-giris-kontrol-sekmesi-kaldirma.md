# G90 — Öğretmen portalı "Giriş Kontrol (QR)" Yakında sekmesinin kaldırılması — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` ile TEK dalga (A: kaynak kod · B: testler). Fable kod yazmaz. Her Workflow
> çağrısından ÖNCE `cd "E:/Proje/Kayıt"`. Temiz çalışma ağacıyla başlanır (`git status` boş, `dev`; son commit `e1952ad4`).
> Brainstorming sınıflandırması: **bounded** (mevcut sekme çubuğundan bir yer tutucunun sökülmesi; yeni akış yok).
> **Onay:** kullanıcı 2026-09-23 — C3 QR kiosk İPTAL ("kiosk işini iptal edip planlardan silelim", docs commit `e1952ad4`);
> ardından AskUserQuestion "Öğretmen portalındaki Giriş Kontrol (QR) Yakında sekmesi ne olsun?" → **"Kaldır"**.

**Hedef:** İptal edilen QR kiosk özelliğini "yakında" diye vaat eden `giris` sekmesi öğretmen portalından kalkar. Sekme çubuğu
8 → **7 sekme** (Günlük Yoklama · Mesajlar · Foto & Video Galerisi · Günlük Akış · İlaç Takibi · Gelişim Raporu · Şube Taslakları),
hepsi gerçek içerik. Artık hiçbir sekme Yakında yer tutucusu göstermediği için `YakindaSekme` bileşeni (teacher-portal) ve
`TEACHER_PORTAL_METIN.yakinda` sözlüğü ölü koda döner ve silinir. Eski `?sekme=giris` yer imleri `teacher.tsx`'in mevcut
"tanınmayan değer → `mesajlar`" kuralıyla zaten Mesajlar'a düşer — yönlendirme eklenmez.

**Mimari (değişmez):** `OgretmenSekmeId` birleşimi ve `SEKMELER` dizisi tek kaynaktır (`OGRETMEN_SEKME_KIMLIKLERI`
diziden türetilir). `teacher.tsx`'teki koşullu render zinciri son dalı `taslaklar` olacak biçimde kapanır; `else` dalı
(`YakindaSekme`) kalkar. `features/announcements/components/yakinda-sekme.tsx` BAĞIMSIZ bir bileşendir ve KALIR (Toplu
İletişim sekmesi hâlâ Yakında) — yalnız yorumlarındaki silinen dosyaya atıf düzeltilir.

## Dosya gerçekleri (2026-09-23, `e1952ad4`)

- `apps/web/src/features/teacher-portal/components/sekme-cubugu.tsx`: satır 1 `QrCode` import'u (tek kullanım satır 42);
  satır 26-34 `OgretmenSekmeId` birleşimi (`'giris'` satır 31); satır 36-48 `SEKMELER` (`{ id: 'giris', … icon: QrCode }` satır 42);
  yorumlar satır 5 "6 sabit sekme", satır 12 birlik tipi listesi `'giris'`, satır 17-20 "(şu an YakindaSekme)".
- `apps/web/src/routes/portal/teacher.tsx`: satır 16 `YakindaSekme` import'u; satır 31-32 başlık yorumunda "+ 1 Yakında
  sekmesi (giriş — …)"; satır 130-134 `: aktifSekme === 'taslaklar' ? (<SubeTaslaklariSekmesi …/>) : (<YakindaSekme
  baslik={TEACHER_PORTAL_METIN.sekmeler[aktifSekme]} />)`.
- `apps/web/src/features/teacher-portal/components/yakinda-sekme.tsx`: tek tüketici `teacher.tsx` → dosya SİLİNİR.
- `apps/web/src/features/teacher-portal/messages.ts`: satır 36-37 ve 43-46 "bracket erişimi ZORUNLU" yorumları (gerekçe
  `teacher.tsx`'teki `sekmeler[aktifSekme]` erişimiydi — kalkıyor); satır 39 `giris: 'Giriş Kontrol (QR)'`; satır 56-62
  `yakinda` bloğu + üstündeki 4 satır yorum.
- `apps/web/src/features/announcements/components/yakinda-sekme.tsx` satır 6-7 ve `apps/web/src/features/announcements/messages.ts`
  satır 214: silinen `teacher-portal/components/yakinda-sekme.tsx` dosyasına yorum atfı — yalnız yorum düzelir, kod değişmez.
- `apps/web/tests/routes/teacher-portal.test.tsx` satır 292-302: `it.each([['giris', TEACHER_PORTAL_METIN.sekmeler.giris]])`
  "Yakında içeriği gösterir" testi → kalkar; yerine 7 sekme + "Giriş Kontrol" sekmesinin OLMADIĞI negatif ölçümü.
- `apps/web/tests/routes/teacher-portal-gelisim.test.tsx:490`, `teacher-portal-gunluk-akis.test.tsx:638`,
  `teacher-portal-ilac.test.tsx:369`: `expect(screen.queryByText(TEACHER_PORTAL_METIN.yakinda.aciklama)).not.toBeInTheDocument()`
  negatif satırları → anahtar silindiği için tsc kırılır; satır kaldırılır (üstteki pozitif beklenti zaten gerçek içeriği ölçer).
- Başka tüketici yok: `Giriş Kontrol` / `sekme=giris` e2e'de geçmez; `QrCode` ikonu başka dosyada kullanılmaz;
  showcase `routes/dev/showcase/iletisim-section.tsx` `SekmeCubugu`'nu `'mesajlar'` ile kullanır (dokunulmaz, tsc doğrular).

## Görevler

### Sonnet-A — kaynak kod
1. `sekme-cubugu.tsx`: `'giris'` birleşimden ve `SEKMELER`'den çıkar; `QrCode` import'unu sil; satır 5/12/17-20 yorumlarını
   gerçek duruma getir (7 sekme; `giris`/`YakindaSekme` atfı kalmasın). Sıra ve diğer 7 öğe AYNEN.
2. `teacher.tsx`: `YakindaSekme` import'unu sil; zincirin son dalı `taslaklar` (`: (<SubeTaslaklariSekmesi orgId={orgId ?? ''} />)`);
   başlık yorumundaki "+ 1 Yakında sekmesi" ifadesini kaldır (7 sekme, hepsi gerçek — G90 notu tek cümle).
3. `yakinda-sekme.tsx` (teacher-portal) dosyasını sil (`git rm`).
4. `messages.ts`: `sekmeler.giris` anahtarını ve `yakinda` bloğunu (üst yorumuyla) sil; "bracket erişimi ZORUNLU" yorumlarını
   gerçek duruma getir (artık `teacher.tsx`'te `sekmeler[aktifSekme]` erişimi YOK).
5. announcements iki yorum satırını düzelt (silinen dosyaya atıf yerine "eski teacher-portal Yakında bileşeniyle aynı görsel
   dil; o bileşen G90'da kaldırıldı" gibi tek cümle). Kod değişmez.
6. `npx tsc --noEmit` (apps/web) + `npx eslint` değişen dosyalar → 0. Testleri B yazar; A test koşmaz.

### Sonnet-B — testler
1. `teacher-portal.test.tsx`: 292-302 `it.each` bloğunu sil. Yerine aynı `describe` içinde bir test: `tablist` içinde
   `getAllByRole('tab')` uzunluğu **7** ve `queryByRole('tab', { name: /Giriş Kontrol/ })` **null** (negatif). Mevcut testler AYNEN.
2. Üç test dosyasında `TEACHER_PORTAL_METIN.yakinda.aciklama` negatif satırlarını sil (yalnız o satır; pozitif beklentiler kalır).
3. G15 `?sekme=` describe'ında tanınmayan değer testi varsa `giris` değerini örnek olarak ekle (isteğe bağlı; yoksa yeni test yazma).
4. `npx vitest run tests/routes/teacher-portal.test.tsx tests/routes/teacher-portal-gelisim.test.tsx
   tests/routes/teacher-portal-gunluk-akis.test.tsx tests/routes/teacher-portal-ilac.test.tsx` — A'nın anahtar silmesi
   tamamlanmadan `yakinda` referansı olmayan hâl zaten tsc'ye takılmaz; kırmızı yalnız A'ya bağlıysa `engeller`e yazılır.

## Kabul ölçütleri
- `grep -c "id: 'giris'" apps/web/src/features/teacher-portal/components/sekme-cubugu.tsx` = 0 ve `grep -c "QrCode"` = 0; `OgretmenSekmeId` 7 üyeli.
- `apps/web/src/features/teacher-portal/components/yakinda-sekme.tsx` YOK (`git status` `D`).
- `grep -ci "yakinda\|yakında" apps/web/src/routes/portal/teacher.tsx` = 0; `grep -c "YakindaSekme"` = 0.
- `grep -ci "giris:\|yakinda" apps/web/src/features/teacher-portal/messages.ts` = 0.
- `grep -rn "teacher-portal/components/yakinda-sekme\|teacher-portal/YakindaSekme" apps/web/src` = 0.
- `grep -rn "yakinda" apps/web/tests/routes/teacher-portal*.test.tsx` = 0; `grep -c "'giris'" apps/web/tests/routes/teacher-portal.test.tsx` ≤ 1 (yalnız `?sekme=` tanınmayan-değer örneği olarak).
- `teacher-portal.test.tsx`'te 7 sekme + "Giriş Kontrol" yok negatif testi VAR ve yeşil.
- `npx tsc --noEmit` 0 · `npx eslint` değişen dosyalar 0 · dört teacher-portal test dosyası yeşil (Opus koşar).
- Sekme sırası değişmedi: yoklama · mesajlar · galeri · gunluk-akis · ilac · gelisim · taslaklar.

## Yasaklar
- `components/ui/sekme-cubugu.tsx` (jenerik), `features/announcements/components/yakinda-sekme.tsx`'in KODU, showcase, e2e, `_headers`, migration'lar — dokunulmaz.
- `?sekme=giris` için yönlendirme/alias eklenmez. Sekme sırası/etiketleri değişmez. Yeni bağımlılık yok. `npm run build` koşulmaz.
- Doküman (teknik-mimari §9.7/§11.1 #29a/§19, hafıza) Fable'ın işi — Sonnet dokunmaz.

## Kapanış (Fable)
Build + lint + TAM vitest → commit `refactor(g90): …` → teknik-mimari §9.7 + §11.1 #29a ("7 sekme, hepsi gerçek; Giriş Kontrol (QR)
KALDIRILDI 2026-09-23") + §19 satırına ek + hafıza `qr-kiosk-iptal` güncellemesi → docs commit. Push YOK (toplu push politikası).
