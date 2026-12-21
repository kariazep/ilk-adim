// apps/web/tests/features/sayfa-aciklama-uzunlugu.test.ts
// G93-D-1 Görev A1 — ORTAK sayfa açıklaması testi. Bu dosyayı YALNIZ
// Sonnet-A yazar (görev kartı §4); A'nın 12 satırı (kendi sözlüklerinden,
// gerçek nesne üzerinden) + B'nin 10 satırı (fees/guardians/finance/
// reminders/staff-members/leave/transport/bulletins/media — görev kartının
// "arayuzler" alanında BİREBİR verildi) — plan
// docs/superpowers/plans/2026-09-24-g93-d-metin-revizyonu.md §A1 tablosuyla
// AYNI 22 açıklama. G93-D-2 Görev 3 (Sonnet-A) — D-1'de D-2'ye devredilen 3
// açıklama (analytics.sayfa/summaries.ogretmen/summaries.veli) + kura/
// dağıtım ile eski sohbet ekranının 6 YENİ açıklaması eklenerek 22 + 9 = 31 açıklamaya
// genişlemişti (D2_SATIRLARI, aşağıda); G96 Koşu D1 Yardım Merkezi sayfa
// açıklamasını (G96_SATIRLARI, aşağıda) AYRI bir satır olarak ekledi.
// G97-B — /assistant rotası G96'da kaldırıldığından o ekranın kendi sayfa
// açıklaması (D2_SATIRLARI'nda) artık hiçbir ekranda GÖRÜNMEZ; bu satır ve
// sözlük anahtarı birlikte silindi — D2_SATIRLARI 9'dan 8 satıra düşer, toplam liste
// 22 + 8 + 1 = 31 satır olarak AYNI kalır. Y3-3 — ön kayıt sayfasının açıklaması da
// söküldü: D2_SATIRLARI 7 satır, toplam liste 22 + 7 + 1 = 30 satır. Y4-6 — Öğretmen Odası
// sayfası kalktı, açıklaması yerine Günlük Akış ve Galeri sayfalarının iki açıklaması girdi:
// B'nin satırları 10 → 11, toplam liste 23 + 7 + 1 = 31 satır.
//
// B'nin sözlüklerini TİP BAĞIMLILIĞI OLMADAN (`oku`, aşağıda) okuruz: B bu
// koşuyu henüz bitirmemişse ilgili anahtar `undefined` gelir ve o satır
// KIRMIZI kalır (Opus B tamamlanınca tam koşuda doğrular) — ama bu dosya
// `tsc --noEmit`'i asla KIRMAZ, çünkü property erişimi `unknown` üzerinden
// çalışır, sözlüğün `as const` şekline bağımlı DEĞİLDİR.
import { describe, expect, it } from 'vitest';

import { DASHBOARD_METIN } from '../../src/features/dashboard/messages';
import { CHILDREN_METIN } from '../../src/features/children/messages';
import { CLASSES_METIN } from '../../src/features/classes/messages';
import { ATTENDANCE_METIN } from '../../src/features/attendance/messages';
import { REPORTS_METIN } from '../../src/features/reports/messages';
import { ANNOUNCEMENTS_METIN } from '../../src/features/announcements/messages';
import { ATTENDANCE_ALERT_METIN } from '../../src/features/attendance-alerts/messages';
import { CALENDAR_METIN } from '../../src/features/calendar/messages';
import { HEALTH_METIN } from '../../src/features/health/messages';
import { DOCUMENTS_METIN } from '../../src/features/documents/messages';
import { FEES_METIN } from '../../src/features/fees/messages';
import { GUARDIANS_METIN } from '../../src/features/guardians/messages';
import { FINANCE_METIN } from '../../src/features/finance/messages';
import { REMINDERS_METIN } from '../../src/features/reminders/messages';
import { STAFF_MEMBERS_METIN } from '../../src/features/staff-members/messages';
import { LEAVE_METIN } from '../../src/features/leave/messages';
import { TRANSPORT_METIN } from '../../src/features/transport/messages';
import { BULTEN_METIN } from '../../src/features/bulletins/messages';
import { MEDIA_METIN } from '../../src/features/media/messages';
import { LOTTERY_METIN } from '../../src/features/lottery/messages';
import { DISTRIBUTION_METIN } from '../../src/features/distribution/messages';
import { ANALYTICS_METIN } from '../../src/features/analytics/messages';
import { SUMMARIES_METIN } from '../../src/features/summaries/messages';
import { YARDIM_METIN } from '../../src/features/help/messages';

// Nokta-yolu ile TİP BAĞIMLILIĞI OLMADAN okur (görev kartı §4 AYNEN) —
// `kok` bilerek `unknown`; sözlüğün gerçek `as const` şekli burada hiç
// KULLANILMAZ, bu yüzden eksik bir ara-anahtar derleme zamanında hata
// ÜRETMEZ, yalnız çalışma zamanında `undefined` döner (test KIRMIZI kalır).
function oku(kok: unknown, yol: string): unknown {
  return yol
    .split('.')
    .reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), kok);
}

// Unicode-farkında ikinci tekil sınırları — düz `\b` Türkçe 'ı' harfini
// kelime-dışı saydığından "sınıf/sınıfın/sınıflar" içindeki "sın"ı yanlışlıkla
// yakalar (görev kartının uyardığı, plandaki YANLIŞ regex'in dersi). `\p{L}`
// (Unicode harf sınıfı) kelime sınırı yerine kullanılır.
const IKINCI_TEKIL_ZAMIR = /(?<!\p{L})(sen|sana|seni|senin|kendin)(?!\p{L})/u;
const IKINCI_TEKIL_EK = /(sin|sın|sun|sün)(?!\p{L})/u;

interface AciklamaSatiri {
  readonly etiket: string;
  readonly kok: unknown;
  readonly yol: string;
  readonly beklenen: string;
}

// Sonnet-A — 11 satır (kendi sözlükleri; bu koşuda YAZILDI, bkz. ilgili
// messages.ts dosyaları).
const A_SATIRLARI: readonly AciklamaSatiri[] = [
  {
    etiket: 'dashboard.aciklama',
    kok: DASHBOARD_METIN,
    yol: 'aciklama',
    beklenen: 'Bugünün özeti: dikkat gerektiren işler, yoklama ve aidat durumu.',
  },
  {
    etiket: 'children.liste.aciklama',
    kok: CHILDREN_METIN,
    yol: 'liste.aciklama',
    beklenen: 'Kayıtlı öğrenciler; ad, sınıf ve duruma göre süzülebilir.',
  },
  {
    etiket: 'classes.liste.aciklama',
    kok: CLASSES_METIN,
    yol: 'liste.aciklama',
    beklenen: 'Eğitim yılına göre sınıflar, kapasite ve öğretmen ataması.',
  },
  {
    etiket: 'attendance.aciklama',
    kok: ATTENDANCE_METIN,
    yol: 'aciklama',
    beklenen: 'Seçilen sınıfın günlük yoklaması; mazeret onayları üstte.',
  },
  {
    etiket: 'attendance.gecmisSayfa.aciklama',
    kok: ATTENDANCE_METIN,
    yol: 'gecmisSayfa.aciklama',
    beklenen: 'Geçmiş günlerin yoklama kayıtları, sınıf ve tarihe göre.',
  },
  {
    etiket: 'reports.aciklama',
    kok: REPORTS_METIN,
    yol: 'aciklama',
    beklenen: 'Sınıf için günlük rapor; taslak ya da hazır olarak kaydedilir.',
  },
  {
    etiket: 'announcements.liste.aciklama',
    kok: ANNOUNCEMENTS_METIN,
    yol: 'liste.aciklama',
    beklenen: 'Okul duyuruları: hazırlama ve yazdırma.',
  },
  {
    etiket: 'attendance-alerts.uyariEkrani.aciklama',
    kok: ATTENDANCE_ALERT_METIN,
    yol: 'uyariEkrani.aciklama',
    beklenen: 'Devamsızlık uyarıları için resmî yazı üretimi ve geçmişi.',
  },
  {
    etiket: 'calendar.sayfa.aciklama',
    kok: CALENDAR_METIN,
    yol: 'sayfa.aciklama',
    beklenen: 'Okul etkinlikleri ve MEB resmî takvimi.',
  },
  {
    etiket: 'health.sayfa.aciklama',
    kok: HEALTH_METIN,
    yol: 'sayfa.aciklama',
    beklenen: 'Öğrencilerin alerji, hastalık ve özel durum bilgileri.',
  },
  {
    etiket: 'documents.sayfa.aciklama',
    kok: DOCUMENTS_METIN,
    yol: 'sayfa.aciklama',
    beklenen: 'Kayıt evraklarının teslim durumu ve eksik evrak yazıları.',
  },
];

// Sonnet-B — 10 satır (görev kartı "arayuzler" alanında BİREBİR verildi;
// B kendi koşusunda yazar — bu satırlar B tamamlanana kadar KIRMIZI kalabilir).
const B_SATIRLARI: readonly AciklamaSatiri[] = [
  {
    etiket: 'fees.faturalar.aciklama',
    kok: FEES_METIN,
    yol: 'faturalar.aciklama',
    beklenen: 'Faturalar, tahsilatlar ve geciken ödemeler.',
  },
  {
    etiket: 'fees.planlar.aciklama',
    kok: FEES_METIN,
    yol: 'planlar.aciklama',
    beklenen: 'Eğitim yılına göre aidat planları ve tutarları.',
  },
  {
    etiket: 'guardians.aciklama',
    kok: GUARDIANS_METIN,
    yol: 'aciklama',
    beklenen: 'Veli kayıtları ve çocuk bağlantıları.',
  },
  {
    etiket: 'finance.sayfa.aciklama',
    kok: FINANCE_METIN,
    yol: 'sayfa.aciklama',
    // G99 Koşu B — dönem seçici geldi; sayfa açıklaması seçili dönemi anlatır (features/finance/messages.ts sayfa.aciklama).
    beklenen: 'Seçili dönemin aidat tahsilatı, diğer gelirler ve giderleri.',
  },
  {
    etiket: 'reminders.sayfa.aciklama',
    kok: REMINDERS_METIN,
    yol: 'sayfa.aciklama',
    beklenen: 'Geciken aidatlar için hatırlatma metni hazırlama, kopyalama ve yazdırma.',
  },
  {
    etiket: 'staff-members.sayfa.aciklama',
    kok: STAFF_MEMBERS_METIN,
    yol: 'sayfa.aciklama',
    beklenen: 'Okul personeli, vardiya planı ve bugün izinli olanlar.',
  },
  {
    etiket: 'leave.sayfa.aciklama',
    kok: LEAVE_METIN,
    yol: 'sayfa.aciklama',
    beklenen: 'Personel izin talepleri ve onay durumu.',
  },
  {
    etiket: 'transport.sayfa.aciklama',
    kok: TRANSPORT_METIN,
    yol: 'sayfa.aciklama',
    beklenen: 'Servis güzergâhları, şoförler ve öğrenci atamaları.',
  },
  {
    etiket: 'bulletins.gunlukAkisSayfasi.aciklama',
    kok: BULTEN_METIN,
    yol: 'gunlukAkisSayfasi.aciklama',
    beklenen: 'Sınıfın günlük akış bülteni: hazırlama, yazdırma ve kopyalama.',
  },
  {
    etiket: 'media.galeriSayfasi.aciklama',
    kok: MEDIA_METIN,
    yol: 'galeriSayfasi.aciklama',
    beklenen: 'Sınıf fotoğraf ve videoları: ekleme ve klasöre kaydetme.',
  },
];

// G93-D-2 Görev 3 (Sonnet-A) — 7 satır: D-1'de D-2'ye devredilen 3 açıklama
// (analytics.sayfa/summaries.ogretmen/summaries.veli — D-1 durum notu AYNEN)
// + kura/dağıtımın 4 YENİ açıklaması (görev kartının "arayuzler" alanında
// BİREBİR verildi; Y3-3: ön kayıt açıklaması düştü). G97-B — eski sohbet ekranının
// açıklaması buradan SİLİNDİ: /assistant rotası G96'da kaldırıldığından bu
// açıklamayı gösteren bir ekran artık yok (sözlük anahtarı da aynı gerekçeyle
// silindi).
const D2_SATIRLARI: readonly AciklamaSatiri[] = [
  {
    etiket: 'lottery.basvurular.aciklama',
    kok: LOTTERY_METIN,
    yol: 'basvurular.aciklama',
    beklenen: 'Kura dönemine ait başvurular; ekleme, düzenleme ve öncelik bilgileri.',
  },
  {
    etiket: 'lottery.cekim.aciklama',
    kok: LOTTERY_METIN,
    yol: 'cekim.aciklama',
    beklenen: 'Kura dönemi tanımı, listeyi dondurma ve çekim adımları.',
  },
  {
    etiket: 'lottery.sonuclar.aciklama',
    kok: LOTTERY_METIN,
    yol: 'sonuclar.aciklama',
    beklenen: 'Çekim sonuçları: asil, yedek ve kayda dönüştürme.',
  },
  {
    etiket: 'distribution.aciklama',
    kok: DISTRIBUTION_METIN,
    yol: 'aciklama',
    beklenen: 'Öğrencilerin sınıflara dengeli dağıtımı için öneri ve uygulama.',
  },
  {
    etiket: 'analytics.sayfa.aciklama',
    kok: ANALYTICS_METIN,
    yol: 'sayfa.aciklama',
    beklenen: 'Yoklama, öğrenci hareketi, iletişim ve finans verileri; dönem ve kampüse göre.',
  },
  {
    etiket: 'summaries.ogretmen.aciklama',
    kok: SUMMARIES_METIN,
    yol: 'ogretmen.aciklama',
    beklenen: 'Bugünün kadro, katılım ve rapor durumu.',
  },
  {
    etiket: 'summaries.veli.aciklama',
    kok: SUMMARIES_METIN,
    yol: 'veli.aciklama',
    beklenen: 'Cari dönemin KVKK onayı ve aidat durumu.',
  },
];

// G96 Koşu D1 (Sonnet-A) — YARDIM_METIN.aciklama (Yardım Merkezi sayfa
// açıklaması, plan §6 D1.2/D1.6 kabul ölçütü 8). Mevcut satır kalıbıyla,
// yukarıdaki dizilere DOKUNULMADAN, ayrı bir satır olarak eklenir.
const G96_SATIRLARI: readonly AciklamaSatiri[] = [
  {
    etiket: 'help.aciklama',
    kok: YARDIM_METIN,
    yol: 'aciklama',
    beklenen: 'İşlerin nasıl yapılacağını adım adım anlatan konular ve sık sorulanlar.',
  },
];

function satirlariKosStr(satirlar: readonly AciklamaSatiri[]) {
  it.each(satirlar.map((satir) => [satir.etiket, satir] as const))(
    '%s — sözlükte birebir, ≤80 karakter, ikinci tekil yok',
    (_etiket, satir) => {
      const deger = oku(satir.kok, satir.yol);
      expect(typeof deger).toBe('string');
      const metin = deger as string;
      expect(metin).toBe(satir.beklenen);
      expect([...metin].length).toBeLessThanOrEqual(80);
      expect(IKINCI_TEKIL_ZAMIR.test(metin)).toBe(false);
      expect(IKINCI_TEKIL_EK.test(metin)).toBe(false);
    },
  );
}

describe('sayfa açıklamaları — Sonnet-A (12 satır)', () => {
  satirlariKosStr(A_SATIRLARI);
});

// B tamamlanınca Opus tam koşuda doğrular (görev kartı §4) — Sonnet-A'nın
// kendi koşusunda bu blok B'nin ilerleme durumuna göre kırmızı olabilir.
describe('sayfa açıklamaları — Sonnet-B (10 satır)', () => {
  satirlariKosStr(B_SATIRLARI);
});

// G93-D-2 (Sonnet-A) — 7 satır (yukarı bkz. D2_SATIRLARI yorumu).
describe('sayfa açıklamaları — G93-D-2 (7 satır)', () => {
  satirlariKosStr(D2_SATIRLARI);
});

describe('sayfa açıklamaları — G96 Koşu D1 (1 satır)', () => {
  satirlariKosStr(G96_SATIRLARI);
});
