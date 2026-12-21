## G46 · Kayıt belgelerinin sistemden üretilmesi

**TİP:** Uygulama · **Bağımlılık:** G45 (evrak takibi) · **Oturum:** 2-4 ·
**Durum:** KAPANDI 2026-09-14 (yerel `dev`, push aşama kapanışında) ·
**Spec:** `docs/superpowers/specs/2026-09-12-g46-belge-uretimi-design.md` (Rev. 1) + mevzuat metinleri
`docs/superpowers/specs/2026-09-12-g46-mevzuat-ekleri.md` · **Plan:** `docs/superpowers/plans/2026-09-12-g46-belge-uretimi.md`
(Dalga A-F + E-2) · **Rapor:** `docs/audit/60-kayit-belgeleri.md` · **Kod:** `e61d0ed5` A · `4f4e26a1` B · `ff331341` C ·
`b0888a82` D · `d35b4349` E · `3231b542` E-2 · **Mimari:** teknik-mimari.md §7.2s

### Neden

G45 belgelerin teslim edilip edilmediğini izliyor ama belgeleri **okul kendisi
hazırlıyor**: veli formu boş kâğıda dolduruyor, sekreter bilgileri sisteme ikinci kez
giriyor. Oysa bu belgelerin içeriğinin neredeyse tamamı zaten sistemde duruyor:

| Belge | Sistemdeki karşılığı |
|---|---|
| Acil Durumlarda Başvuru Formu (MEB EK-1) | veli iletişim bilgileri · teslim almaya yetkili kişiler (G22 vasi/veli kapsamı) · servis kaydı (G21) · çocuk kimlik bilgileri |
| Öğrenci Bilgi Formu | çocuk profili · sağlık beyanı (alerji, sürekli ilaç, kan grubu) · kardeş bilgisi · veli meslek/iletişim |
| Öğrenci Kayıt Sözleşmesi | aidat modülündeki ücret planı · taksit düzeni · indirim (kardeş/personel) · veli kimlik bilgileri |

Altyapı da hazır: `features/official-letter` bugün dört belge türü üretiyor
(`ogrenci_kayit`, `saglik_bilgi`, `aidat_makbuzu`, `kvkk_acik_riza`) ve A4 yazdırma
kalıbı çalışıyor.

### Kapsam

1. **MEB EK-1 Acil Durumlarda Başvuru Formu** — resmî alan setiyle (anne / baba /
   üçüncü şahıs: ad-soyad, ev-iş adresi ve telefonu, yakınlık; çocuğun okula geliş-dönüş
   şekli: Aile / Servis / Diğer; veli imza alanı). Kaynak alan eşlemesi G45 spec'i §3'te.
2. **Öğrenci Bilgi Formu** — MEB rehberlik formunun ölçülü bir alt kümesi.
   ⚠ Aylık gelir, din, nüfus cüzdanı seri no gibi alanlar **toplanmaz** (KVKK md.4
   ölçülülük; G45 spec'i §3).
3. **Öğrenci Kayıt Sözleşmesi** — Bakanlıkça yayımlanan standart form
   (OOKGM, 07.01.2025). Ücret tablosu aidat modülünden doldurulur; "Özel Hususlar"
   okul tanımlı serbest maddeler.
4. Üretilen çıktı **G45'in evrak takibine bağlanır**: belge basıldıktan sonra personel
   "imzalı kopya teslim alındı" işaretini tek tıkla atabilir.

### Bağlayıcı sınırlar

- Üretilen çıktının **ıslak imzaya eşdeğer olduğu iddia edilmez.** e-imza / uzaktan onayın
  MEB nezdinde ıslak imza yerine geçtiğine dair kaynak bulunamadı (G45 keşfi). Arayüz
  yalnız "yazdır ve imzalat" der.
- MEB antedi, valilik başlığı, e-yazışma kurum kodu **basılmaz** — hiçbir kiracı gerçek bir
  MEB kurumu değildir (`features/official-letter/messages.ts` SAPMA 1b/2 kararları aynen).
- Sağlık verisi içeren alanlar (alerji, ilaç, kan grubu) yalnız `health_data` açık rızası
  varsa forma basılır; yoksa alan boş bırakılır ve gerekçesi altta belirtilir.
- Şablonlar okul düzeyinde özelleştirilebilmeli (logo, ek maddeler) ama zorunlu mevzuat
  metni kilitli kalmalı.

### Önce oku

- `docs/superpowers/specs/2026-09-03-g45-evrak-takibi-design.md` — §3 (mevzuat ve alan
  setleri), §12 (bu işin neden ayrıldığı)
- `apps/web/src/features/official-letter/` — mevcut dört tür, evrak no üreteci, A4 kalıbı,
  MEB antedine dair üç sapma kararı
- `teknik-mimari.md` §11.1 (ekran envanteri) ve §16 (KVKK)

### Nasıl başlanır

Bu kart bir **spec değildir**. `superpowers:brainstorming` ile başlanır: form şablonlarının
nasıl saklanacağı (kodda mı, org düzeyinde tablo mu), PDF üretiminin nerede olacağı
(istemci yazdırma mı, Edge Function mı) ve sözleşme ücret tablosunun aidat modülüyle
bağının nasıl kurulacağı kullanıcı kararlarıdır.
