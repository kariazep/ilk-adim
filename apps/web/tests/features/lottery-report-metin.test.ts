// apps/web/tests/features/lottery-report-metin.test.ts — G41 Kura v2 Görev
// 13. `supabase/functions/lottery-report/sozlesme.ts` BİLEREK Deno'suz saf
// TS'tir (`manage-lottery/sozlesme.ts` İLE AYNI ilke — bkz. o dosyanın
// başlık yorumu) — bu yüzden gerçek EF çalışma zamanına (Deno) hiç ihtiyaç
// DUYMADAN doğrudan İTHAL EDİLİP saf-fonksiyon testleri yazılabilir: katman
// etiketleri (v1 iki + v2 dört anahtar), doğrudan dayanak cümlesi, havuz
// dışı sınıf eşlemesi (ozel_egitim → okul kararı, KVKK savunması), çekildi
// işareti, aile_bolundu iki-sebep niteleme metni, drand URL üretimi + parite.
// Ağa/DB'ye HİÇ ÇIKILMAZ — TÜMÜ saf fonksiyon girdi/çıktısı.
import { describe, it, expect } from 'vitest';
import {
  TIER_KEY_PHRASES_V1,
  TIER_KEY_PHRASES_V2,
  PRIORITY_FLAG_KEYS_V2_KOPYA,
  tierDescription,
  buildTierLines,
  DOGRUDAN_DAYANAK_CUMLESI,
  havuzDisiSinifi,
  POSITION_REASON_LABELS,
  positionReasonLabel,
  cekildiIsareti,
  aileBolunduNiteligi,
  UNMET_KIND_LABELS,
  unmetKindLabel,
  CONSTRAINT_RULE_LABELS,
  UNLOCK_REASON_LABELS,
  RESCHEDULE_REASON_LABELS,
  unlockReasonLabel,
  rescheduleReasonLabel,
  PLACEMENT_EVENT_KIND_LABELS,
  placementEventKindLabel,
  BEACON_MODE_LABELS,
  SALON_ENTROPY_METHOD_LABELS,
  beaconModeLabel,
  salonEntropyMethodLabel,
  TEMPLATE_LABELS,
  templateLabel,
  drandRoundUrl,
  formatCalendarDate,
  chunkHex,
  TUTANAK_SECTION_HEADINGS,
  kilitGrupSatiri,
  salonEntropiSatiri,
  buildKarsilanamayanlarLines,
  buildKisiBazliKarsilanamayanlarLines,
} from '../../../../supabase/functions/lottery-report/sozlesme';
import { beaconRelayUrls } from '../../../../supabase/functions/_shared/beacon';
import { PRIORITY_FLAG_KEYS_V2 } from '@shared/lottery';

// ════════════════════════════════════════════════════════════════════
// Katman etiketleri — v2 dört anahtar (görev kartı AYNEN) + v1 iki anahtar
// (Görev 12'den DEVİR, DEĞİŞMEDİ) + parite (@shared/lottery ile).
// ════════════════════════════════════════════════════════════════════
describe('TIER_KEY_PHRASES_V2 — dört anahtar (görev kartı AYNEN)', () => {
  it('tam olarak dört anahtar taşır', () => {
    expect(Object.keys(TIER_KEY_PHRASES_V2).sort()).toEqual(
      ['deferred_first_grade', 'in_catchment', 'sibling', 'staff_child'].sort(),
    );
  });

  it('görev kartındaki BİREBİR Türkçe ifadeleri taşır', () => {
    expect(TIER_KEY_PHRASES_V2.deferred_first_grade).toBe('İlkokulu ertelenmiş (69-71 ay)');
    expect(TIER_KEY_PHRASES_V2.in_catchment).toBe('Kayıt alanında ikamet');
    expect(TIER_KEY_PHRASES_V2.sibling).toBe('Kardeşi okulda kayıtlı olanlar');
    expect(TIER_KEY_PHRASES_V2.staff_child).toBe('Personel çocuğu');
  });

  it('PARİTE — anahtar kümesi @shared/lottery:PRIORITY_FLAG_KEYS_V2 ile AYNI (sürüklenme koruması)', () => {
    expect([...PRIORITY_FLAG_KEYS_V2_KOPYA].sort()).toEqual([...PRIORITY_FLAG_KEYS_V2].sort());
    for (const key of PRIORITY_FLAG_KEYS_V2) {
      expect(Object.prototype.hasOwnProperty.call(TIER_KEY_PHRASES_V2, key)).toBe(true);
    }
  });
});

describe('TIER_KEY_PHRASES_V1 — iki anahtar (Görev 12 mirası, DEĞİŞMEDİ)', () => {
  it('sibling/staff_child ifadelerini korur', () => {
    expect(TIER_KEY_PHRASES_V1).toEqual({ sibling: 'kardeşi olanlar', staff_child: 'personel çocuğu olanlar' });
  });
});

describe('tierDescription / buildTierLines — jenerik (v1/v2 paylaşımlı)', () => {
  it('boş katman "Kalan herkes" döner', () => {
    expect(tierDescription([], TIER_KEY_PHRASES_V2)).toBe('Kalan herkes');
  });

  it('tanınmayan anahtar ham kodu geri düşürür (fail-open görüntü)', () => {
    expect(tierDescription(['bilinmeyen_anahtar'], TIER_KEY_PHRASES_V2)).toBe('Bilinmeyen_anahtar');
  });

  it('birden çok anahtar "ve" ile birleşir ve ilk harf Türkçe büyütülür', () => {
    expect(tierDescription(['sibling', 'staff_child'], TIER_KEY_PHRASES_V2)).toBe(
      'Kardeşi okulda kayıtlı olanlar ve Personel çocuğu',
    );
  });

  it('örtük "kalan herkes" — hiçbir katman boş dizi DEĞİLSE otomatik eklenir', () => {
    const lines = buildTierLines([['deferred_first_grade'], ['in_catchment']], TIER_KEY_PHRASES_V2);
    expect(lines).toEqual([
      'Öncelik 1: İlkokulu ertelenmiş (69-71 ay)',
      'Öncelik 2: Kayıt alanında ikamet',
      'Öncelik 3: Kalan herkes',
    ]);
  });

  it('açık boş-dizi katman VARSA otomatik ek YAPILMAZ', () => {
    const lines = buildTierLines([['sibling'], []], TIER_KEY_PHRASES_V1);
    expect(lines).toEqual(['Öncelik 1: Kardeşi olanlar', 'Öncelik 2: Kalan herkes']);
  });
});

// ════════════════════════════════════════════════════════════════════
// Doğrudan yerleştirme — kişi bazlı gerekçe kodu YOK, yalnız genel dayanak.
// ════════════════════════════════════════════════════════════════════
describe('DOGRUDAN_DAYANAK_CUMLESI', () => {
  it('md.11(4)/12(5)/12(7) kapsamına atıf yapar, kişi bazlı kod içermez', () => {
    expect(DOGRUDAN_DAYANAK_CUMLESI).toContain('md.11(4)/12(5)/12(7)');
    expect(DOGRUDAN_DAYANAK_CUMLESI).not.toMatch(/sehit_gazi|ozel_egitim|personel_cocugu|koruma_altinda|milli_sporcu/);
  });
});

// ════════════════════════════════════════════════════════════════════
// Havuz dışı sınıf eşlemesi — ÜÇ sınıf, ozel_egitim ASLA yazılmaz.
// ════════════════════════════════════════════════════════════════════
describe('havuzDisiSinifi — üç sınıf, KVKK savunması', () => {
  it('yas_disi → "Yaş aralığı dışı"', () => {
    expect(havuzDisiSinifi('yas_disi')).toBe('Yaş aralığı dışı');
  });

  it('belge_eksik → "Belge eksik"', () => {
    expect(havuzDisiSinifi('belge_eksik')).toBe('Belge eksik');
  });

  it('okul_karari → "Okul kararı"', () => {
    expect(havuzDisiSinifi('okul_karari')).toBe('Okul kararı');
  });

  it('diger → "Okul kararı" (üçüncü kovaya düşer)', () => {
    expect(havuzDisiSinifi('diger')).toBe('Okul kararı');
  });

  it('ozel_egitim (havuz_disi CHECK kümesinde YOK, savunmacı) → "Okul kararı" — ASLA literal yazılmaz', () => {
    expect(havuzDisiSinifi('ozel_egitim')).toBe('Okul kararı');
  });

  it('null/tanınmayan kod → "Okul kararı" (fail-closed)', () => {
    expect(havuzDisiSinifi(null)).toBe('Okul kararı');
    expect(havuzDisiSinifi(undefined)).toBe('Okul kararı');
    expect(havuzDisiSinifi('hic-bir-kod')).toBe('Okul kararı');
  });

  it('hiçbir sınıf sonucu ham kodu/sağlık ifadesini SIZDIRMAZ (denetim eki DIŞI güvence)', () => {
    for (const code of ['yas_disi', 'belge_eksik', 'okul_karari', 'diger', 'ozel_egitim', null, 'x']) {
      expect(havuzDisiSinifi(code)).not.toMatch(/ozel_egitim|sağlık|health/i);
    }
  });
});

describe('positionReasonLabel — denetim eki kişi bazlı etiketler (dokuz kod)', () => {
  it('yedi doğrudan + dört havuz_disi kodunun BİRLEŞİMİNİ (dokuz benzersiz) kapsar', () => {
    const kodlar = [
      'sehit_gazi',
      'ozel_egitim',
      'personel_cocugu',
      'koruma_altinda',
      'milli_sporcu',
      'okul_karari',
      'diger',
      'yas_disi',
      'belge_eksik',
    ];
    expect(Object.keys(POSITION_REASON_LABELS).sort()).toEqual([...kodlar].sort());
    for (const kod of kodlar) {
      expect(positionReasonLabel(kod)).not.toBe(kod);
    }
  });

  it('null/boş kod "—" döner', () => {
    expect(positionReasonLabel(null)).toBe('—');
    expect(positionReasonLabel(undefined)).toBe('—');
  });
});

// ════════════════════════════════════════════════════════════════════
// "Çekildi" işareti — withdrawn_after_lock bayrağından.
// ════════════════════════════════════════════════════════════════════
describe('cekildiIsareti', () => {
  it('true → " (çekildi)"', () => {
    expect(cekildiIsareti(true)).toBe(' (çekildi)');
  });
  it('false → boş dize', () => {
    expect(cekildiIsareti(false)).toBe('');
  });
});

// ════════════════════════════════════════════════════════════════════
// aile_bolundu niteleme — KONTROLÖR EKİ: iki sebep, note içeriğine göre.
// ════════════════════════════════════════════════════════════════════
describe('aileBolunduNiteligi — KONTROLÖR EKİ iki-sebep ayrımı', () => {
  it('note "family_shrunk" içeriyorsa "üye çekildi" nitelemesi eklenir', () => {
    expect(aileBolunduNiteligi(['Aile bileti kucumesi: ... (family_shrunk).'])).toContain('üye çekildi');
  });

  it('BİRLEŞİK dal (split VE family_shrunk aynı anda) da "üye çekildi" nitelemesine düşer', () => {
    expect(
      aileBolunduNiteligi(['Aile bileti kismi terfi: yetersiz bosalma VE ... elendi (family_shrunk).']),
    ).toContain('üye çekildi');
  });

  it('note YALNIZ personel onaylı bölme metni taşıyorsa (family_shrunk YOK) düz bölünme notu döner', () => {
    const sonuc = aileBolunduNiteligi(['Aile bileti bolunerek terfi edildi: personel onayiyla kismi terfi.']);
    expect(sonuc).not.toContain('üye çekildi');
    expect(sonuc).toContain('personel onayıyla');
  });

  it('birden çok note içinde HERHANGİ biri family_shrunk taşırsa nitelik yine "üye çekildi"', () => {
    const sonuc = aileBolunduNiteligi([
      'Aile bileti bolunerek terfi edildi: personel onayiyla kismi terfi.',
      'Aile bileti kucumesi: ... (family_shrunk).',
    ]);
    expect(sonuc).toContain('üye çekildi');
  });

  it('boş/null dizi (savunmacı düşüş) düz bölünme notuna düşer', () => {
    expect(aileBolunduNiteligi([])).not.toContain('üye çekildi');
    expect(aileBolunduNiteligi([null, undefined])).not.toContain('üye çekildi');
  });
});

// ════════════════════════════════════════════════════════════════════
// Karşılanamayanlar / gevşetmeler / kilit-açma-erteleme / yerleştirme
// olayı / beacon-salon etiket sözlükleri — tamlık + fail-open kontrolü.
// ════════════════════════════════════════════════════════════════════
describe('UNMET_KIND_LABELS — sekiz kind (lottery_unmet_requests CHECK’i AYNEN)', () => {
  it('sekiz kind tamamını kapsar', () => {
    expect(Object.keys(UNMET_KIND_LABELS).sort()).toEqual(
      ['ayni', 'ayri', 'aile_ayri', 'aile_gruplar_arasi', 'aile_bolundu', 'tercih_sinif', 'kaynastirma_tavani', 'kapasite_bolme'].sort(),
    );
  });

  it('tanınmayan kind ham değeri fail-open döner', () => {
    expect(unmetKindLabel('bilinmeyen')).toBe('bilinmeyen');
  });
});

describe('CONSTRAINT_RULE_LABELS / gevşetme kuralları', () => {
  it('üç kuralı kapsar (kaynastirma_tavani/aile_ayri/kapasite_bolme)', () => {
    expect(Object.keys(CONSTRAINT_RULE_LABELS).sort()).toEqual(
      ['kaynastirma_tavani', 'aile_ayri', 'kapasite_bolme'].sort(),
    );
  });
});

describe('kilit-açma / erteleme sebep etiketleri', () => {
  it('unlock beş kodu kapsar', () => {
    expect(Object.keys(UNLOCK_REASON_LABELS).sort()).toEqual(
      ['gec_basvuru', 'geri_cekme', 'veri_duzeltme', 'kural_duzeltme', 'diger'].sort(),
    );
    expect(unlockReasonLabel('gec_basvuru')).toBe('Geç başvuru');
    expect(unlockReasonLabel(null)).toBe('—');
  });

  it('reschedule dört kodu kapsar', () => {
    expect(Object.keys(RESCHEDULE_REASON_LABELS).sort()).toEqual(
      ['salon_gecikmesi', 'teknik_ariza', 'okul_karari', 'diger'].sort(),
    );
    expect(rescheduleReasonLabel('teknik_ariza')).toBe('Teknik arıza');
    expect(rescheduleReasonLabel(undefined)).toBe('—');
  });
});

describe('yerleştirme olayı + beacon/salon + şablon etiketleri', () => {
  it('PLACEMENT_EVENT_KIND_LABELS iki kind kapsar', () => {
    expect(Object.keys(PLACEMENT_EVENT_KIND_LABELS).sort()).toEqual(['vacated', 'reserve_promoted'].sort());
    expect(placementEventKindLabel('vacated')).toBe('Boşalma');
    expect(placementEventKindLabel('bilinmeyen')).toBe('bilinmeyen');
  });

  it('BEACON_MODE_LABELS iki mod kapsar', () => {
    expect(Object.keys(BEACON_MODE_LABELS).sort()).toEqual(['drand', 'salon'].sort());
    expect(beaconModeLabel('drand')).toContain('Drand');
    expect(beaconModeLabel(null)).toBe('—');
  });

  it('SALON_ENTROPY_METHOD_LABELS üç yöntemi kapsar', () => {
    expect(Object.keys(SALON_ENTROPY_METHOD_LABELS).sort()).toEqual(['veli_secimi', 'zar', 'diger'].sort());
    expect(salonEntropyMethodLabel('zar')).toBe('Zar');
  });

  it('TEMPLATE_LABELS iki şablonu kapsar', () => {
    expect(Object.keys(TEMPLATE_LABELS).sort()).toEqual(['ozel', 'resmi'].sort());
    expect(templateLabel('resmi')).toContain('Resmî');
    expect(templateLabel(null)).toBe('—');
  });
});

// ════════════════════════════════════════════════════════════════════
// drand URL üretimi — PARİTE `_shared/beacon.ts:beaconRelayUrls` ile.
// ════════════════════════════════════════════════════════════════════
describe('drandRoundUrl — PARİTE _shared/beacon.ts ile', () => {
  it('bir round için beaconRelayUrls([0]) ile BİREBİR aynı URL üretir', () => {
    for (const round of [1, 12345, 987654321]) {
      const [ilkRelay] = beaconRelayUrls(round);
      expect(drandRoundUrl(round)).toBe(ilkRelay);
    }
  });

  it('null/undefined/boş round → null (tutanak yazıcısı "—" ile karşılar)', () => {
    expect(drandRoundUrl(null)).toBeNull();
    expect(drandRoundUrl(undefined)).toBeNull();
    expect(drandRoundUrl('')).toBeNull();
  });

  it('string round da (postgrest bigint→string dönüşü) doğru URL üretir', () => {
    const [ilkRelay] = beaconRelayUrls(555);
    expect(drandRoundUrl('555')).toBe(ilkRelay);
  });
});

// ════════════════════════════════════════════════════════════════════
// Tarih/hex biçimleme yardımcıları.
// ════════════════════════════════════════════════════════════════════
describe('formatCalendarDate', () => {
  it('YYYY-MM-DD → dd.MM.yyyy', () => {
    expect(formatCalendarDate('2026-09-15')).toBe('15.09.2026');
  });
  it('null/boş → "—"', () => {
    expect(formatCalendarDate(null)).toBe('—');
    expect(formatCalendarDate(undefined)).toBe('—');
  });
  it('beklenmeyen biçim ham değeri fail-open döner', () => {
    expect(formatCalendarDate('bozuk-tarih')).toBe('bozuk-tarih');
  });
});

describe('chunkHex', () => {
  it('64 haneli hex\'i 8\'lik gruplara böler', () => {
    const hex = '0123456789abcdef'.repeat(4);
    expect(chunkHex(hex).split(' ')).toHaveLength(8);
  });
});

// ════════════════════════════════════════════════════════════════════
// G41 Kura v2 Görev 13 düzeltme turu 1 (kontrolör incelemesi) — üç yeni
// bölüm üreticisi + bir bölüm-sırası sabiti. `buildKarsilanamayanlarLines`
// testleri BLOKER (KVKK) bulgusunun bekçisidir (madde 1/6).
// ════════════════════════════════════════════════════════════════════
describe('TUTANAK_SECTION_HEADINGS — 10 sabit bölüm, spec §8 md.1-10 sırasıyla AYNEN', () => {
  it('tam 10 başlık taşır, tekrar YOK', () => {
    expect(TUTANAK_SECTION_HEADINGS).toHaveLength(10);
    expect(new Set(TUTANAK_SECTION_HEADINGS).size).toBe(10);
  });

  it('sıra spec md.1-10 ile BİREBİR eşleşir', () => {
    expect(TUTANAK_SECTION_HEADINGS).toEqual([
      'Komisyon ve Onay',
      'Kurallar',
      'Kilit Kanıtları',
      'Tören Kanıtları',
      'Doğrudan Yerleştirme',
      'Havuz Dışı Bırakılanlar',
      'Grup Başına Sonuçlar',
      'Karşılanamayan İstekler ve Gevşetilen Kısıtlar',
      'Doğrulama',
      'İmzalar',
    ]);
  });
});

// ════════════════════════════════════════════════════════════════════
// Y7-4 kartı P1-11 (A5, G7) — `index.ts` Deno kodudur, ithal edilmez; kaynağı metin olarak taranır. Yazdırılan
// metnin PDF'ten okunması masaüstü pencere testindedir.
// ════════════════════════════════════════════════════════════════════
describe('lottery-report/index.ts — web adresi ve doğrulama kodu yok, yöntem yazılı (Y7-4)', () => {
  const kaynak = Object.values(
    import.meta.glob('../../../../supabase/functions/lottery-report/index.ts', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>,
  )[0].replaceAll('\r\n', '\n');
  // İki işaret arasındaki kaynak metni verir.
  const bolum = (bas: string, son: string): string => {
    const i = kaynak.indexOf(bas);
    const j = kaynak.indexOf(son, i + bas.length);
    expect(i, bas).toBeGreaterThan(-1);
    expect(j, son).toBeGreaterThan(i);
    return kaynak.slice(i, j);
  };

  it('halka açık sayfa, doğrulama kodu, drand bağlantısı ve http adresi yazdırılmaz; verify_code okunmaz', () => {
    for (const eski of ['kura/', 'Doğrulama kodu', 'Kamuya açık sayfa', 'Drand doğrulama bağlantısı', 'drandRoundUrl', 'verify_code']) {
      expect(kaynak.includes(eski), eski).toBe(false);
    }
    expect(/w\.text\([^;]*https?:/.test(kaynak)).toBe(false);
  });

  it('sonuç çıktısında imzalardan önceki satır yöntemdir', () => {
    const imzadanOnce = bolum("w.heading('Yedek Liste');", "w.heading('İmzalar');");
    expect(imzadanOnce).toContain('w.text(`Yöntem: ${beaconModeLabel(lottery.beacon_mode)}`, { gapAfter: 16 });');
  });

  it('tutanağın "Doğrulama" bölümü: drand ve salon satırları ile ortak kapanış satırı birebir', () => {
    const dogrulama = bolum('w.heading(TUTANAK_SECTION_HEADINGS[8]);', 'w.heading(TUTANAK_SECTION_HEADINGS[9]);');
    expect(dogrulama).toContain("lottery.beacon_mode === 'drand'");
    expect(dogrulama).toContain(
      "`Rastgelelik kaynağı: drand ${lottery.beacon_chain ?? '—'} zinciri, tur ${lottery.beacon_round ?? '—'}.`",
    );
    expect(dogrulama).toContain(
      "'Rastgelelik kaynağı: salonda üretilen değer (Tören Kanıtları bölümünde yazılıdır).'",
    );
    expect(dogrulama).toContain(
      "'Bu tutanaktaki özetler ve rastgelelik değeriyle çekiliş bağımsız olarak yeniden hesaplanabilir.'",
    );
    expect(dogrulama.match(/w\.text\(/g)).toHaveLength(2);
  });

  it('"Tören Kanıtları" bölümünde yöntem, beacon imzası ve rastgelelik satırları durur (K-Y7-2)', () => {
    const kanit = bolum('w.heading(TUTANAK_SECTION_HEADINGS[3]);', 'w.heading(TUTANAK_SECTION_HEADINGS[4]);');
    for (const satir of ['`Yöntem: ${', '`Beacon imzası: ${', '`Beacon randomness: ${']) expect(kanit).toContain(satir);
  });
});

describe('kilitGrupSatiri — "Toplam:" etiketi (düzeltme turu 1, madde 2)', () => {
  it('"Toplam:" etiketini kullanır, "Havuz:" DEĞİL (locked.groups[].count havuz+doğrudan TOPLAMIDIR)', () => {
    const satir = kilitGrupSatiri('5 Yaş', { key: 'bes_yas', count: 12, direct: 2, se_count: 1 });
    expect(satir).toContain('Toplam: 12');
    expect(satir).not.toContain('Havuz:');
    expect(satir).toContain('Doğrudan: 2');
    expect(satir).toContain('Kaynaştırma: 1');
  });

  it('grup verisi bulunamazsa (g undefined) tire ile düşer', () => {
    const satir = kilitGrupSatiri('4 Yaş', undefined);
    expect(satir).toBe('  4 Yaş — Toplam: —, Doğrudan: —, Kaynaştırma: —');
  });
});

describe('salonEntropiSatiri — moddan bağımsız (düzeltme turu 1, madde 3)', () => {
  it('entropi doluysa satır üretir — fonksiyon HİÇ mod PARAMETRESİ almaz (drand/salon ayrımı ÇAĞIRANDA değil burada)', () => {
    const satir = salonEntropiSatiri('482913', 'zar');
    expect(satir).toContain('482913');
    expect(satir).toContain('Zar');
  });

  it('entropi yoksa (null) null döner — çağıran satırı hiç basmaz', () => {
    expect(salonEntropiSatiri(null, null)).toBeNull();
  });

  it('entropi VARSA yöntem null bile olsa yine satır üretir (savunmacı — "—" ile karşılanır)', () => {
    const satir = salonEntropiSatiri('123456', null);
    expect(satir).not.toBeNull();
    expect(satir).toContain('123456');
  });
});

describe('buildKarsilanamayanlarLines — BLOKER (KVKK) bekçisi: kaynastirma_tavani KİŞİ BAZLI OLAMAZ', () => {
  const groupOrder = ['bes_yas', 'dort_yas'];
  const groupLabels = { bes_yas: '5 Yaş', dort_yas: '4 Yaş' };

  it('kaynastirma_tavani unmet satırları HİÇBİR ZAMAN candidate_no ile birlikte tek satırda YAZILMAZ', () => {
    const lines = buildKarsilanamayanlarLines({
      unmet: [
        { age_group_key: 'bes_yas', candidate_no: 7, other_candidate_no: null, kind: 'kaynastirma_tavani' },
        { age_group_key: 'bes_yas', candidate_no: 12, other_candidate_no: null, kind: 'kaynastirma_tavani' },
        { age_group_key: 'dort_yas', candidate_no: 3, other_candidate_no: null, kind: 'kaynastirma_tavani' },
      ],
      groupOrder,
      groupLabels,
      kaynastirmaCountByGroup: { bes_yas: 2, dort_yas: 1 },
      aileBolunduNotesByCandidateNo: {},
    });
    // Bekçi: HİÇBİR satır "kaynaştırma" (case-insensitive) İLE "Aday No"yu
    // AYNI ANDA taşımaz — kişi bazlı SE ilişkilendirmesi YAPISAL olarak imkânsız.
    for (const line of lines) {
      if (/kaynaştırma/i.test(line)) {
        expect(line).not.toMatch(/Aday No/);
      }
    }
    // Ham aday numaraları (7/12/3) da hiçbir satırda GEÇMEZ.
    expect(lines.join('\n')).not.toMatch(/\b7\b|\b12\b|\b3\b/);
  });

  it('ham "kaynastirma_tavani"/"ozel_egitim" kod dizesi ÇIKTIDA HİÇ geçmez (yalnız Türkçe etiket)', () => {
    const lines = buildKarsilanamayanlarLines({
      unmet: [{ age_group_key: 'bes_yas', candidate_no: 1, other_candidate_no: null, kind: 'kaynastirma_tavani' }],
      groupOrder,
      groupLabels,
      kaynastirmaCountByGroup: { bes_yas: 1, dort_yas: 0 },
      aileBolunduNotesByCandidateNo: {},
    });
    const metin = lines.join('\n');
    expect(metin).not.toMatch(/kaynastirma_tavani|ozel_egitim/);
    expect(metin).toContain('Kaynaştırma tavanı gevşetmesi: 1 aday');
  });

  it("toplam KANONİK kaynak kaynastirmaCountByGroup'tur — ham unmet satır SAYISI DEĞİL (bilerek UYUMSUZ verilir)", () => {
    // unmet dizisinde kaynastirma_tavani HİÇ yok, ama kaynastirmaCountByGroup
    // dolu — motor çıktısı (unmet_summary) KAZANMALI.
    const lines = buildKarsilanamayanlarLines({
      unmet: [],
      groupOrder,
      groupLabels,
      kaynastirmaCountByGroup: { bes_yas: 5, dort_yas: 0 },
      aileBolunduNotesByCandidateNo: {},
    });
    expect(lines).toContain('5 Yaş — Kaynaştırma tavanı gevşetmesi: 5 aday');
  });

  it('grup sayısı 0 ise o grup İÇİN aggregate satır BASILMAZ', () => {
    const lines = buildKarsilanamayanlarLines({
      unmet: [],
      groupOrder,
      groupLabels,
      kaynastirmaCountByGroup: { bes_yas: 0, dort_yas: 0 },
      aileBolunduNotesByCandidateNo: {},
    });
    expect(lines).toEqual(['Karşılanamayan istek yok.']);
  });

  it("kaynastirma_tavani DIŞINDAKİ kind'ler KİŞİ BAZLI (aday no ile) kalmaya devam eder (spec §8 md.8 AYNEN)", () => {
    const lines = buildKarsilanamayanlarLines({
      unmet: [{ age_group_key: 'bes_yas', candidate_no: 42, other_candidate_no: 43, kind: 'ayni' }],
      groupOrder,
      groupLabels,
      kaynastirmaCountByGroup: {},
      aileBolunduNotesByCandidateNo: {},
    });
    expect(lines[0]).toContain('Aday No 42');
    expect(lines[0]).toContain('Aday No 43');
  });

  it('aile_bolundu satırına aileBolunduNotesByCandidateNo üzerinden AYNI niteleme uygulanır', () => {
    const lines = buildKarsilanamayanlarLines({
      unmet: [{ age_group_key: 'bes_yas', candidate_no: 9, other_candidate_no: null, kind: 'aile_bolundu' }],
      groupOrder,
      groupLabels,
      kaynastirmaCountByGroup: {},
      aileBolunduNotesByCandidateNo: { 9: ['Aile bileti kucumesi: ... (family_shrunk).'] },
    });
    expect(lines[0]).toContain('üye çekildi');
  });

  it("tanımsız (Record'ta olmayan) bir aday için notes boş dizi varsayılır (savunmacı)", () => {
    const lines = buildKarsilanamayanlarLines({
      unmet: [{ age_group_key: 'bes_yas', candidate_no: 99, other_candidate_no: null, kind: 'aile_bolundu' }],
      groupOrder,
      groupLabels,
      kaynastirmaCountByGroup: {},
      aileBolunduNotesByCandidateNo: {},
    });
    expect(lines[0]).not.toContain('üye çekildi');
  });

  it('tümü boşsa (unmet boş + tüm kaynastirma sayıları 0/eksik) tek "Karşılanamayan istek yok." satırı', () => {
    expect(
      buildKarsilanamayanlarLines({
        unmet: [],
        groupOrder,
        groupLabels,
        kaynastirmaCountByGroup: {},
        aileBolunduNotesByCandidateNo: {},
      }),
    ).toEqual(['Karşılanamayan istek yok.']);
  });

  it('aggregate kaynaştırma satırları groupOrder SIRASIYLA eklenir (kişi bazlı satırlardan SONRA)', () => {
    const lines = buildKarsilanamayanlarLines({
      unmet: [{ age_group_key: 'bes_yas', candidate_no: 1, other_candidate_no: null, kind: 'tercih_sinif' }],
      groupOrder,
      groupLabels,
      kaynastirmaCountByGroup: { dort_yas: 3, bes_yas: 2 },
      aileBolunduNotesByCandidateNo: {},
    });
    expect(lines).toEqual([
      '5 Yaş — Sınıf tercihi karşılanamadı — Aday No 1',
      '5 Yaş — Kaynaştırma tavanı gevşetmesi: 2 aday',
      '4 Yaş — Kaynaştırma tavanı gevşetmesi: 3 aday',
    ]);
  });
});

describe('buildKisiBazliKarsilanamayanlarLines — denetim eki kişi bazlı karşılık (düzeltme turu 2, madde 1)', () => {
  const groupLabels = { bes_yas: '5 Yaş', dort_yas: '4 Yaş' };

  it('AYNI girdide, ek üreticisi kaynastirma_tavani\'yi candidate_no + ad-soyad İLE BİRLİKTE basar (tutanak üreticisinin TERSİ)', () => {
    const unmet = [
      { age_group_key: 'bes_yas', candidate_no: 7, other_candidate_no: null, kind: 'kaynastirma_tavani' },
    ];
    const candidateNames = { 7: 'Ada Yılmaz' };

    // Ek üreticisi — VARLIK bekçisi: kişi bazlı satır GEÇER.
    const ekLines = buildKisiBazliKarsilanamayanlarLines({ unmet, groupLabels, candidateNames });
    expect(ekLines).toHaveLength(1);
    expect(ekLines[0]).toContain('Aday No 7');
    expect(ekLines[0]).toContain('Ada Yılmaz');
    expect(ekLines[0]).toContain('Kaynaştırma tavanı gevşetildi');

    // Tutanak üreticisi — YOKLUK bekçisi: AYNI girdide kişi bazlı satır YOK,
    // yalnız grup toplamı ("Kaynaştırma tavanı gevşetmesi: N aday").
    const tutanakLines = buildKarsilanamayanlarLines({
      unmet,
      groupOrder: ['bes_yas', 'dort_yas'],
      groupLabels,
      kaynastirmaCountByGroup: { bes_yas: 1, dort_yas: 0 },
      aileBolunduNotesByCandidateNo: {},
    });
    expect(tutanakLines.join('\n')).not.toContain('Aday No 7');
    expect(tutanakLines.join('\n')).not.toContain('Ada Yılmaz');
    expect(tutanakLines).toEqual(['5 Yaş — Kaynaştırma tavanı gevşetmesi: 1 aday']);
  });

  it('TÜM kind\'leri (kaynastirma_tavani dahil) kapsar — spec §8 "denetim eki: kişi bazlı gerekçe kodları" AYNEN', () => {
    const lines = buildKisiBazliKarsilanamayanlarLines({
      unmet: [
        { age_group_key: 'bes_yas', candidate_no: 1, other_candidate_no: 2, kind: 'ayni' },
        { age_group_key: 'dort_yas', candidate_no: 3, other_candidate_no: null, kind: 'kaynastirma_tavani' },
        { age_group_key: 'bes_yas', candidate_no: 4, other_candidate_no: null, kind: 'kapasite_bolme' },
      ],
      groupLabels,
      candidateNames: { 1: 'Aday Bir', 2: 'Aday İki', 3: 'Aday Üç', 4: 'Aday Dört' },
    });
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain('Aday No 1');
    expect(lines[0]).toContain('Aday No 2'); // other_candidate_no
    expect(lines[1]).toContain('Aday Üç');
    expect(lines[1]).toContain('Kaynaştırma tavanı gevşetildi');
  });

  it('candidateNames haritasında yoksa "—" ile fail-open düşer (savunmacı)', () => {
    const lines = buildKisiBazliKarsilanamayanlarLines({
      unmet: [{ age_group_key: 'bes_yas', candidate_no: 99, other_candidate_no: null, kind: 'kaynastirma_tavani' }],
      groupLabels,
      candidateNames: {},
    });
    expect(lines[0]).toContain('—');
  });

  it('unmet boşsa "Karşılanamayan istek yok." döner', () => {
    expect(buildKisiBazliKarsilanamayanlarLines({ unmet: [], groupLabels, candidateNames: {} })).toEqual([
      'Karşılanamayan istek yok.',
    ]);
  });
});
