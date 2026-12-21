// apps/web/tests/features/announcement-templates.test.ts
// @shared/announcement-templates şema testi — Dalga 2 (iletişim) Görev 12.
// Kaynak: .superpowers/sdd/2026-08-05-dalga-2-iletisim/gorev-12-brief.md Adım 3
// ("vitest (HAZIR_SABLONLAR şema testi: 8 kayıt, alanlar dolu)"). İskelet:
// meb-calendar.test.ts (Görev 10) — @shared sabit vitest kalıbı AYNEN.
//
// KAYIT SAYISI NOTU (öz-inceleme): brief "8 kayıt" der; kaynak commit'te
// (git show 4ff0a4c:src/components/AnnouncementsPanel.tsx, satır 37+ — eski uygulama, silindi —
// ANNOUNCEMENT_TEMPLATES) GERÇEKTEN 8 kayıt var (toplanti/gezi/kura/aidat/
// tatil/saglik/gosteri/beslenme) — meb-calendar'daki 13→14 uyuşmazlığının
// AKSİNE burada brief/kaynak sayısı BİREBİR örtüşüyor.
import { describe, it, expect } from 'vitest';
import { HAZIR_SABLONLAR } from '@shared/announcement-templates';

describe('@shared/announcement-templates — HAZIR_SABLONLAR', () => {
  it('kaynak committeki (4ff0a4c) gerçek kayıt sayısını taşır (8)', () => {
    expect(HAZIR_SABLONLAR).toHaveLength(8);
  });

  it('her kayıt kategori/başlık/içerik alanlarını taşır ve boş değildir', () => {
    for (const sablon of HAZIR_SABLONLAR) {
      expect(sablon.kategori.length).toBeGreaterThan(0);
      expect(sablon.baslik.length).toBeGreaterThan(0);
      expect(sablon.icerik.length).toBeGreaterThan(0);
    }
  });

  it('başlıklar DB kısıtından (announcement_templates.title ≤120) sıkı veya eşit kalır', () => {
    for (const sablon of HAZIR_SABLONLAR) {
      expect(sablon.baslik.length).toBeLessThanOrEqual(120);
    }
  });

  it('içerikler DB kısıtından (announcement_templates.body ≤5000) sıkı veya eşit kalır', () => {
    for (const sablon of HAZIR_SABLONLAR) {
      expect(sablon.icerik.length).toBeLessThanOrEqual(5000);
    }
  });

  it('yalnız kaynaktaki 5 kategoriyi kullanır (Toplantı & Etkinlik / Kayıt & Kabul / Mali İşler / Acil & Sağlık / Eğitim & Beslenme)', () => {
    const kategoriler = new Set(HAZIR_SABLONLAR.map((sablon) => sablon.kategori));
    expect(kategoriler).toEqual(
      new Set(['Toplantı & Etkinlik', 'Kayıt & Kabul', 'Mali İşler', 'Acil & Sağlık', 'Eğitim & Beslenme'])
    );
  });

  it('tüm başlıklar tekildir (aynı başlık iki kez tekrar etmez)', () => {
    const basliklar = HAZIR_SABLONLAR.map((sablon) => sablon.baslik);
    expect(new Set(basliklar).size).toBe(basliklar.length);
  });

  it("ilk kayıt (kaynak sıralamasıyla senkron) Olağan Veli Toplantısı Daveti", () => {
    expect(HAZIR_SABLONLAR[0].kategori).toBe('Toplantı & Etkinlik');
    expect(HAZIR_SABLONLAR[0].baslik).toBe('Olağan Veli Toplantısı Daveti');
  });

  it("son kayıt (kaynak sıralamasıyla senkron) Aylık Beslenme ve Yemek Listesi Yayınlanması", () => {
    const son = HAZIR_SABLONLAR[HAZIR_SABLONLAR.length - 1];
    expect(son.kategori).toBe('Eğitim & Beslenme');
    expect(son.baslik).toBe('Aylık Beslenme ve Yemek Listesi Yayınlanması');
  });
});
