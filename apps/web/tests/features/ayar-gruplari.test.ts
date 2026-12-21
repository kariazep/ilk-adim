// apps/web/tests/features/ayar-gruplari.test.ts — G55 Dalga 0
import { describe, it, expect } from 'vitest';
import { AYAR_ROTALARI, GRUP_SLUGLARI, listelenirMi, sayfaRotasi } from '../../src/features/settings/ayar-rotalari';
import { AYAR_GRUPLARI, gorunurGruplar, grupBul, sayfaKonumMetni } from '../../src/features/settings/ayar-gruplari';
import { aramaEslesenler } from '../../src/features/settings/ayar-dizini';
import { SETTINGS_METIN } from '../../src/features/settings/messages';

// Y4-8 (F10) — kampüs sayısı 2: "Kampüsler" listelenir (sayımlar bu koşulda ölçülür).
const kimlikler = (kampusSayisi = 2) =>
  gorunurGruplar(kampusSayisi).flatMap((g) => g.sayfalar.map((s) => s.kimlik));

describe('AYAR_GRUPLARI — sözleşme × metin birleşimi', () => {
  it('her rota bir grupta, ad/açıklama dolu, sıra sözleşmeyle aynı', () => {
    const duz = AYAR_GRUPLARI.flatMap((g) => g.sayfalar);
    expect(duz.map((s) => s.rota)).toEqual(AYAR_ROTALARI.map((r) => r.rota));
    for (const s of duz) {
      expect(s.ad.trim()).not.toBe('');
      expect(s.aciklama.trim()).not.toBe('');
    }
    expect(AYAR_GRUPLARI.map((g) => g.slug)).toEqual([...GRUP_SLUGLARI]);
    for (const g of AYAR_GRUPLARI) expect(g.ad).toBe(SETTINGS_METIN.gruplar[g.slug].ad);
  });
});

describe('gorunurGruplar', () => {
  // G67-C Görev 2 (Sonnet-B) — 'okul/egitim-yili' eklendi: owner 11 → 12, admin 10 → 11.
  // Y2-1: 'abonelik/plan' sayfası söküldü: owner 12 → 11 (admin 11 aynen — plan zaten owner-only'ydi).
  // Y3-2b: 'destek/destek' sayfası ve Destek grubu söküldü: owner 11 → 10, admin 11 → 10, grup 5 → 4.
  // Y3-3: 'kayit/on-kayit' sayfası söküldü: owner 10 → 9, admin 10 → 9.
  // Y4-9c: Hesaplar ve Davetler sayfası kalktı: owner 9 → 8, admin 9 → 8.
  // Y5-5b (2026-12-08): izin süzgeci kalktı — liste rol sormaz.
  // Y8-3 (G16): Okul grubunun sonuna 'okul/yedekleme' girdi: 8 → 9.
  // Y8-5: Okul grubunun sonuna 'okul/guncelleme' girdi: 9 → 10.
  it('4 grup / 10 sayfa (iki kampüs)', () => {
    expect(gorunurGruplar(2)).toHaveLength(4);
    expect(kimlikler()).toHaveLength(10);
  });
  it('kayit/kvkk, okul/egitim-yili ve okul/yedekleme listede (iki kampüs)', () => {
    const k = kimlikler();
    expect(k).toContain('kayit/kvkk');
    expect(k).toContain('okul/egitim-yili');
    expect(k).toContain('okul/yedekleme');
    expect(sayfaKonumMetni('okul/yedekleme')).toBe(`Okul ${SETTINGS_METIN.arama.konumAyraci} Yedekleme`);
  });
});

// Y4-8 (F10) — "Kampüsler" sayfası yalnız kampüs sayısı 1'den büyükken listelenir; rota korunur.
describe('Kampüsler tek kampüste listelenmez (Y4-8 F10)', () => {
  it('yalnız okul/kampusler kaydı cokKampus taşır', () => {
    const cokKampuslu = AYAR_ROTALARI.filter((r) => 'cokKampus' in r && r.cokKampus).map((r) => `${r.grup}/${r.sayfa}`);
    expect(cokKampuslu).toEqual(['okul/kampusler']);
  });

  it('listelenirMi: cokKampus yok YA DA kampüs > 1', () => {
    const kampusler = sayfaRotasi('okul/kampusler');
    const bilgiler = sayfaRotasi('okul/bilgiler');
    expect(listelenirMi(kampusler, 0)).toBe(false);
    expect(listelenirMi(kampusler, 1)).toBe(false);
    expect(listelenirMi(kampusler, 2)).toBe(true);
    expect(listelenirMi(bilgiler, 1)).toBe(true);
  });

  it('gorunurGruplar(1) Kampüsler\'i içermez (9 sayfa), gorunurGruplar(2) içerir (10 sayfa)', () => {
    expect(kimlikler(1)).not.toContain('okul/kampusler');
    expect(kimlikler(1)).toHaveLength(9);
    expect(kimlikler(2)).toContain('okul/kampusler');
    expect(kimlikler(2)).toHaveLength(10);
    // Okul grubu tek kampüste de görünür (Bilgiler ve Eğitim Yılı kalır).
    expect(gorunurGruplar(1).map((g) => g.slug)).toEqual([...GRUP_SLUGLARI]);
  });

  it('aramaEslesenler tek kampüste Kampüsler sayfasının ayarlarını döndürmez, iki kampüste döndürür', () => {
    const tek = aramaEslesenler('kampüs', 1);
    expect(tek.filter((s) => s.sayfa === 'okul/kampusler')).toEqual([]);
    const cok = aramaEslesenler('kampüs', 2);
    expect(cok.filter((s) => s.sayfa === 'okul/kampusler').map((s) => s.cipa)).toEqual([
      'ayar-kampus-liste',
    ]);
    // Öbür sayfaların ayarları kampüs sayısından etkilenmez.
    expect(aramaEslesenler('okul adı', 1).length).toBeGreaterThan(0);
  });
});

describe('sayfaKonumMetni', () => {
  it('"Okul › Kampüsler" biçimi', () => {
    expect(sayfaKonumMetni('okul/kampusler')).toBe(`Okul ${SETTINGS_METIN.arama.konumAyraci} Kampüsler`);
    expect(sayfaKonumMetni('hesabim/profil')).toBe(`Hesabım ${SETTINGS_METIN.arama.konumAyraci} Profilim`);
    expect(grupBul('kayit').ad).toBe('Kayıt ve Onaylar');
  });
});
