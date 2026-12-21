// features/medication/messages.ts — Dalga 3 (sağlık & kayıt) Görev 6: İlaç
// Takibi ekranının (features/medication/components/ilac-kayitlari.tsx)
// metinleri + hata sözlüğü. Kaynak (git show 4ff0a4c:src/lib/i18n/translations/
// service.ts, `medication.*` — dosya adı yanıltıcı, ilaç anahtarları burada)
// BİREBİR TR literalleri; hata sözlüğü kalıbı features/health/messages.ts:
// mapHealthError AYNEN (brief AYNEN talimatı — `riza_yok` health'teki metnin
// BİREBİR kopyası, aynı RPC ailesinin AYNI iş kuralı).
//
// NÖTR modül (medication/api.ts İLE AYNI ilke) — başka bir feature'a
// bağımlılık YOK.

const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';

export const MEDICATION_METIN = {
  ogrenciListesi: {
    // Kaynakta h2 (sekme üstü) VE h3 (kart başlığı) İKİSİ DE AYNI metni
    // taşıyor (`medication.sectionTitle`) — üst-düzey h2 tekrarı BURADA
    // YOKTUR (/health sayfasının "İlaç Kayıtları" sekmesi ekranı zaten
    // adlandırır), metin yalnız kart başlığı (h3) olarak korunur.
    baslik: 'İlaç Takibi',
    aramaYerTutucu: 'Öğrenci ara...',
    // G28 Adım 5 Kart B · B1 — eski metin "Öğrenci Bulunamadı" bir HATA
    // diliydi (tekil kayıt aranıp bulunamadığında kullanılan ton); burası
    // gerçekte bir BOŞ-DURUM (sınıfta hiç öğrenci yok VEYA arama sıfır
    // sonuç verdi, ilac-kayitlari.tsx'teki `sorted.length === 0` dalı) — repo'nun
    // sibling boş-durum diliyle (documents/health "Öğrenci ... yok") hizalandı.
    // Kısa açıklama eklendi (title-only borcu, B1) — düğme ZORLANMADI: bu
    // ekran öğrenci eklemez, arama da olabilir; genel bir yönlendirme yeterli.
    bos: {
      baslik: 'Öğrenci yok',
      aciklama: 'Sınıfına henüz öğrenci atanmamış olabilir ya da arama sonucu boş.',
    },
    withPlanBadge: 'İlaç planı var',
    planLabel: (plan: string) => `Sağlık planı: ${plan}`,
    noPlan: 'Kayıtlı ilaç planı yok.',
    rizaYokUyari: 'Bu öğrenci için sağlık verisi rızası yok — ilaç kaydı oluşturulamaz.',
    giveTitle: 'İlaç Verildi Kaydı',
    medicationLabel: 'İlaç / doz',
    medicationRequired: 'İlaç adı zorunludur.',
    noteLabel: 'Not (isteğe bağlı)',
    // Y5-6 (K-Y5-18 (a)) — isteğe bağlı serbest metin; yardım metni yok.
    givenByLabel: 'İlacı veren',
    givenByTooLong: 'Ad en fazla 120 karakter olabilir',
    giveButton: 'Kaydet',
    giveAria: (name: string) => `${name} için ilaç kaydı oluştur`,
    savedAlert: 'İlaç kaydı oluşturuldu.',
  },
  bugun: {
    baslik: 'Bugünkü Kayıtlar',
    bos: 'Bugün ilaç kaydı yok.',
    kayitSayisi: (count: number) => `${count} kayıt`,
  },
  gecmis: {
    baslik: 'Geçmiş Kayıtlar',
    bos: 'İlaç kaydı bulunmuyor.',
  },
  satir: {
    verenEtiket: (name: string) => `Veren: ${name}`,
  },
  hata: {
    baslik: 'İlaç kayıtları yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    // log_medication'ın health_data rıza kapısı (spec karar 4, fail-closed) —
    // normalde form zaten fail-closed davranır (rıza yokken alanlar disabled),
    // bu mesaj yalnız savunmacı bir ikinci kat (rıza tam kayıt sırasında geri
    // çekildiği bir yarış durumu) — features/health/messages.ts:HEALTH_METIN.
    // hatalar.riza_yok İLE BİREBİR (brief AYNEN talimatı).
    riza_yok: 'Sağlık verisi işlenmesi için veli rızası gerekli.',
    bilinmeyen: HATA_GENEL,
  },
} as const;

// log_medication'ın fırlattığı düz Error(kod) literalleri — features/health/
// messages.ts:mapHealthError İLE AYNI "includes" kalıbı (tam eşleşme DEĞİL).
export function mapMedicationError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('yetkisiz')) return MEDICATION_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return MEDICATION_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('riza_yok')) return MEDICATION_METIN.hatalar.riza_yok;
  }
  return MEDICATION_METIN.hatalar.bilinmeyen;
}

// İstanbul-fikstür dersi (Aşama 13 kapanışı — sohbet-akisi.tsx:
// istanbulGunAnahtari/gunAyraciEtiketi İLE AYNI ilke, BİREBİR kopya): takvim
// günü kıyası ASLA çalıştırma ortamının yerel saat dilimiyle (date-fns'in
// `isToday`/`format`'ı JS Date'in YEREL bileşenlerini kullanır) YAPILMAZ —
// okul Türkiye'de, sunucu/CI'nin saat dilimi FARKLI olabilir. `Intl.
// DateTimeFormat`'a AÇIKÇA `timeZone: 'Europe/Istanbul'` verilerek "bugün"
// HER ZAMAN İstanbul takvim gününe göre hesaplanır.
function istanbulGunAnahtari(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

// Kayıt satırının saat damgası (HH:mm) — messages/messages.ts:formatMesajZamani
// İLE AYNI Europe/Istanbul-çıpalı `Intl.DateTimeFormat` kalıbı (kaynağın
// `toLocaleTimeString('tr-TR', {...})`'ının saat dilimi garantili karşılığı).
export function formatIlacSaati(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('hour')}:${get('minute')}`;
}

// Dalga 3 Görev 7 — veli "İlaç Kayıtları" kartının satır damgası (tarih+saat).
// Teacher sekmesi kayıtları "Bugünkü"/"Geçmiş" diye İKİ AYRI karta böldüğünden
// yalnız saat (formatIlacSaati) yeterliydi; veli kartı TEK düz kronolojik
// liste olduğundan (kaynak ParentMedicationCard'ın `formatDateTime(log.
// givenAt, locale)` çağrısının karşılığı) tarih de gerekir — messages/
// messages.ts:formatMesajZamani İLE AYNI "dd.MM.yyyy HH:mm" Europe/Istanbul-
// çıpalı kalıp (iki feature'ın metin sözlükleri birbirine bağımlı OLMASIN
// diye BURADA AYRICA tanımlanır, ithal edilmez — messages.ts başlık
// yorumundaki "kvkk"/"kanal" sözlüklerinin AYNI ilkesi).
export function formatIlacTarihSaat(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')} ${get('hour')}:${get('minute')}`;
}

// "Bugün" ayrımı — kaynağın `todayDateString`/`log.date === today` client-
// side karşılaştırmasının karşılığı (bizim şemamızda ayrı bir `date` kolonu
// YOK, yalnız `given_at` timestamptz) — `istanbulGunAnahtari` ile HEM kaydın
// HEM "şu an"ın İstanbul takvim günü karşılaştırılır.
export function ilacBugunMu(iso: string, simdi: Date = new Date()): boolean {
  return istanbulGunAnahtari(iso) === istanbulGunAnahtari(simdi.toISOString());
}
