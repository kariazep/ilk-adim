// apps/web/tests/features/duyuru-yazdir-onizleme.test.tsx — G93-F Görev E-2.
// Duyuru yazdırma önizlemesinde (yazdir-onizleme.tsx) yayın tarihi ÖNCEDEN
// antette (`YazdirmaAnteti`, "Tarih: …") VE belgeNo satırının yanında
// (`ANNOUNCEMENTS_METIN.incele.belgeTarihi`) İKİ KEZ basılıyordu — bu kapı
// artık TEK basıldığını kanıtlar. `container.textContent` sayımı kullanılır
// (h1-parite-guard/design-guard'ın AYNI "kaynak metin taraması" ilkesi) —
// tarih metni birden çok ayrı DOM metin düğümüne (etiket + değer) bölündüğü
// için `getAllByText` tam eşleşme yerine ham metin sayımı daha güvenilir.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toaster } from '../../src/components/ui/toast';
import { YazdirOnizleme } from '../../src/features/announcements/components/yazdir-onizleme';
import { ANNOUNCEMENTS_METIN, formatDuyuruTarihi } from '../../src/features/announcements/messages';
import type { AnnouncementRow } from '../../src/features/announcements/api';

function duyuru(overrides: Partial<AnnouncementRow> = {}): AnnouncementRow {
  return {
    id: 'a1b2c3d4-0000-0000-0000-000000000000',
    title: 'Veli toplantısı',
    body: 'Bu ayki veli toplantımız cuma günü saat 17:00te yapılacaktır.',
    audience: 'all',
    classIds: [],
    publishedAt: '2026-09-05T10:00:00.000Z',
    ...overrides,
  };
}

function kacKezGeciyor(metin: string, aranan: string): number {
  return metin.split(aranan).length - 1;
}

describe('YazdirOnizleme — yayın tarihi TEK kez basılır (G93-F Görev E-2)', () => {
  it('tarih yalnız antette görünür; belgeNo satırı yalnız numarayı taşır', () => {
    const d = duyuru();
    const { container } = render(<YazdirOnizleme duyuru={d} orgAdi="Papatya Anaokulu" logoUrl={null} />);

    const tarihMetni = formatDuyuruTarihi(d.publishedAt);
    const tumMetin = container.textContent ?? '';

    expect(kacKezGeciyor(tumMetin, tarihMetni)).toBe(1);

    // Belge numarası satırı KORUNUR (yalnız tarih eşi kaldırıldı).
    const belgeNoMetni = ANNOUNCEMENTS_METIN.incele.belgeNo(d.id.slice(0, 8).toUpperCase());
    expect(tumMetin).toContain(belgeNoMetni);
  });

  it('pano formatında da tarih TEK kez basılır', () => {
    const d = duyuru({ id: 'ffffffff-1111-2222-3333-444444444444', publishedAt: '2026-01-15T08:30:00.000Z' });
    const { container, getByRole } = render(
      <YazdirOnizleme duyuru={d} orgAdi="Papatya Anaokulu" logoUrl={null} />,
    );

    fireEvent.click(getByRole('button', { name: ANNOUNCEMENTS_METIN.incele.format.pano }));

    const tarihMetni = formatDuyuruTarihi(d.publishedAt);
    expect(kacKezGeciyor(container.textContent ?? '', tarihMetni)).toBe(1);
  });
});

// Y4-5b (F1, F2) — "Yazdır / PDF" adı ve "Metni kopyala" (başlık + metin, düz yazı).
describe('YazdirOnizleme — Metni kopyala ve Yazdır / PDF (Y4-5b)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('"Metni kopyala" panoya başlık + metni yazar ve iletiyi gösterir', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const d = duyuru();
    render(
      <>
        <Toaster />
        <YazdirOnizleme duyuru={d} orgAdi="Papatya Anaokulu" logoUrl={null} />
      </>,
    );

    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.incele.kopyalaBtn }));

    expect(writeText).toHaveBeenCalledWith(`${d.title}\n\n${d.body}`);
    expect(await screen.findByText(ANNOUNCEMENTS_METIN.incele.kopyalandi)).toBeInTheDocument();
    expect(ANNOUNCEMENTS_METIN.incele.kopyalaBtn).toBe('Metni kopyala');
    expect(ANNOUNCEMENTS_METIN.incele.kopyalandi).toBe('Metin panoya kopyalandı.');
  });

  it('yazdırma düğmesinin adı "Yazdır / PDF"; tıklanınca window.print çağrılır', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    render(<YazdirOnizleme duyuru={duyuru()} orgAdi="Papatya Anaokulu" logoUrl={null} />);

    expect(ANNOUNCEMENTS_METIN.incele.yazdirBtn).toBe('Yazdır / PDF');
    await user.click(screen.getByRole('button', { name: ANNOUNCEMENTS_METIN.incele.yazdirBtn }));

    expect(printSpy).toHaveBeenCalledTimes(1);
  });
});
