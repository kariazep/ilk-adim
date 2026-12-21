import type { LotteryTemplateKey, PriorityFlagKeyV2 } from './lottery';

// packages/shared/src/lottery-templates.ts — G41 Kura v2 (Görev 3). criteria
// v2'nin `template` alanının (@shared/lottery:LOTTERY_TEMPLATE_KEYS) SABİT
// VARSAYILAN içeriği (spec docs/superpowers/specs/2026-08-27-kura-v2-design.md
// §2 "Mevzuat → ürün kuralı" tablosu AYNEN). ZOD'SUZ SAF SABİT — bu dosya
// hiçbir şeyi kendisi DOĞRULAMAZ; personel "Kura" formunda bir şablon
// seçtiğinde bu nesne kopyalanır, `class_ids` okulun GERÇEK sınıflarıyla
// doldurulur ve ardından `@shared/lottery:criteriaV2Schema`'dan geçirilir.
// `class_ids` burada BİLEREK BOŞ (henüz hangi okulun hangi sınıfı olduğu
// bilinmez) — bu yüzden bu sabitlerin KENDİSİ criteriaV2Schema'dan GEÇMEZ
// (class_ids min(1) kapısına takılır); vitest bunu şablon + örnek class_ids
// birleşimiyle sınar (lottery-criteria.test.ts).
//
// Mevzuat kısaltmaları: OÖEİKY = Okul Öncesi Eğitim ve İlköğretim Kurumları
// Yönetmeliği; ÖÖKY = Özel Öğretim Kurumları Yönetmeliği.

// Düzeltme turu 1 (kontrolör bulgusu) — TÜM alanlar `readonly` + `as const
// satisfies` (aşağıda): sığ (`{...group, class_ids: [...]}`) kopya YERİNE
// bir tüketici `group.class_ids.push(...)`/`group.age_groups[0].quota = ...`
// gibi DOĞRUDAN mutasyona kalkışırsa bu artık DERLEME HATASI olur — aksi
// halde bu modül-seviyesi TEK nesne (uygulama ömrü boyunca yaşayan bir
// singleton) kalıcı olarak kirlenir ve HER sonraki tüketici (aynı süreç
// içindeki başka bir okul/istek) bozuk veriyi görürdü.
export interface LotteryTemplateAgeGroup {
  readonly key: string;
  readonly label: string;
  readonly min_months: number;
  readonly max_months: number;
  readonly quota: number;
  readonly reserve_count: number;
  readonly class_ids: readonly string[]; // BOŞ — okul doldurur (bkz. dosya başı yorumu).
}

export interface LotteryTemplateDefinition {
  readonly age_groups: readonly LotteryTemplateAgeGroup[];
  readonly priority_tiers: readonly (readonly PriorityFlagKeyV2[])[];
}

// quota/reserve_count VARSAYILAN başlangıç değerleri — okul kendi gerçek
// kontenjanına göre "Kura" formunda üzerine yazar; burası yalnız şablon
// seçildiğinde formu ÖN-DOLDURAN başlangıç noktası.
const VARSAYILAN_KONTENJAN = 20;
const VARSAYILAN_YEDEK = 5;

// `as const satisfies Record<...>` — `as const` nesneyi DERİN salt-okunur
// (readonly tuple/literal) tipe daraltır (yukarıdaki arayüzlerin `readonly`
// alanlarıyla UYUMLU); `satisfies` bu daraltılmış tipi `Record<
// LotteryTemplateKey, LotteryTemplateDefinition>`'a karşı YAPISAL olarak
// doğrular AMA tipi O ANNOTASYONA GENİŞLETMEZ — `LOTTERY_TEMPLATES.ozel`
// hâlâ kendi tam-literal (ör. `key: 'bes_yas'`) tipini taşır.
export const LOTTERY_TEMPLATES = {
  ozel: {
    age_groups: [
      {
        key: 'bes_yas',
        label: '5 Yaş',
        // OÖEİKY md.11(5)(a) — yaş esası (30 Eylül tamamlanmış ay); md.11(5)(c)
        // — 69-71 ay ertelenmiş öncelik (bu grubun üst sınırı bu yüzden 68
        // değil 71); ÖÖKY 51(1) — 57 aylık eşik özel kurum için de geçerli.
        min_months: 57,
        max_months: 71,
        quota: VARSAYILAN_KONTENJAN,
        reserve_count: VARSAYILAN_YEDEK,
        class_ids: [],
      },
      {
        key: 'dort_yas',
        label: '4 Yaş',
        // OÖEİKY md.11(5)(a) — yaş esası.
        min_months: 45,
        max_months: 56,
        quota: VARSAYILAN_KONTENJAN,
        reserve_count: VARSAYILAN_YEDEK,
        class_ids: [],
      },
      {
        key: 'uc_yas',
        label: '3 Yaş',
        // OÖEİKY md.11(5)(a) — yaş esası.
        min_months: 36,
        max_months: 44,
        quota: VARSAYILAN_KONTENJAN,
        reserve_count: VARSAYILAN_YEDEK,
        class_ids: [],
      },
      {
        key: 'iki_yas',
        label: '2 Yaş',
        // ÖÖKY 51(2)(e) — özel öğretim kurumunda alt yaş sınırı 24 ay (resmî
        // anaokulunda BU GRUP YOK — 'resmi' şablonu yalnız 3 grup taşır).
        min_months: 24,
        max_months: 35,
        quota: VARSAYILAN_KONTENJAN,
        reserve_count: VARSAYILAN_YEDEK,
        class_ids: [],
      },
    ],
    // §2 tablosu: kardeş/personel çocuğu önceliği kayıt alanı/erteleme
    // GEREKTİRMEZ — özel kurumlarda kayıt alanı zorunluluğu YOK.
    priority_tiers: [['sibling'], ['staff_child']],
  },
  resmi: {
    age_groups: [
      {
        key: 'bes_yas',
        label: '5 Yaş',
        // OÖEİKY md.11(5)(a) — yaş esası; md.11(5)(c) — asıl grup 57-68 ay,
        // 36-56 kontenjan kalırsa küçüklere açılır; 69-71 ay ERTELENMİŞ +
        // önceki yıl okul öncesi almamışlar ayrıca ÖNCELİKLİDİR (kontenjandan
        // düşülmez, `deferred_first_grade` bayrağı + öncelik katmanıyla işlenir
        // — bu yüzden grup üst sınırı 68 değil 71 taşınır).
        min_months: 57,
        max_months: 71,
        quota: VARSAYILAN_KONTENJAN,
        reserve_count: VARSAYILAN_YEDEK,
        class_ids: [],
      },
      {
        key: 'dort_yas',
        label: '4 Yaş',
        // OÖEİKY md.11(5)(a)/(c) — "36-56 kontenjan kalırsa" kuralı bu grup
        // ile uc_yas arasında paylaşılır (TEGM SSS: küçükler ancak kontenjan
        // kalırsa alınır — kilit aşamasında UYARI, bu şemanın kapsamı DIŞI).
        min_months: 45,
        max_months: 56,
        quota: VARSAYILAN_KONTENJAN,
        reserve_count: VARSAYILAN_YEDEK,
        class_ids: [],
      },
      {
        key: 'uc_yas',
        label: '3 Yaş',
        // OÖEİKY md.4 — anaokulu yaş aralığı 36-68 ay; alt sınır 36 ay.
        min_months: 36,
        max_months: 44,
        quota: VARSAYILAN_KONTENJAN,
        reserve_count: VARSAYILAN_YEDEK,
        class_ids: [],
      },
    ],
    // §2 tablosu: resmî şablon katmanları [['deferred_first_grade'],
    // ['in_catchment']] (+ örtük "kalan herkes" — üçüncü katman GEREKMEZ,
    // motor katmansız kalanları kendi sırasıyla işler).
    priority_tiers: [['deferred_first_grade'], ['in_catchment']],
  },
} as const satisfies Record<LotteryTemplateKey, LotteryTemplateDefinition>;

// NOT (düzeltme turu 1, kontrolör kararı — YAGNI): önceki taslakta burada
// bir `TIER_KEY_LABELS` (dört öncelik anahtarının Türkçe gösterim etiketi)
// sabiti vardı. Bu sözlüğün BİR TÜKETİCİSİ (form/tutanak ekranı) HENÜZ
// yazılmadığından KALDIRILDI — ne zaman gerçekten tüketileceği görevde
// (Görev 17 tören motoru / personel formu) yeniden, o ekranın GERÇEK i18n
// ihtiyacına göre eklenecek.
