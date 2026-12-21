// apps/web/tests/ui/domain.test.tsx
// Görev 13 — Grup 5: uygulamaya özel komponentler (teknik-mimari.md §9.4).
// Kategori-kimlik ilkesi: ClassBadge KİMLİK → accent pill, ASLA
// semantic tone almaz; FeeStatusBadge/AttendanceToggle/LotteryTicket DURUM →
// semantic tone/Badge tüketir. Eşleme başına ≥1 assert (brief §4).
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ClassBadge } from '../../src/components/ui/class-badge';
import { FeeStatusBadge } from '../../src/components/ui/fee-status-badge';
import { AttendanceToggle } from '../../src/components/ui/attendance-toggle';
import { MoodPicker, type Mood } from '../../src/components/ui/mood-picker';
import { LotteryTicket } from '../../src/components/ui/lottery-ticket';

describe('ClassBadge', () => {
  it('colorIndex → literal bg-class-N/10 + text-class-N sınıfları, ad render edilir', () => {
    render(<ClassBadge colorIndex={3} name="Arı Sınıfı" />);
    const el = screen.getByText('Arı Sınıfı');
    expect(el.className).toContain('bg-class-3/10');
    expect(el.className).toContain('text-class-3');
  });

  it('her 6 renk indeksi kendi literal sınıfını üretir (dinamik string YOK)', () => {
    for (const idx of [1, 2, 3, 4, 5, 6] as const) {
      const { unmount } = render(<ClassBadge colorIndex={idx} name={`Sınıf ${idx}`} />);
      const el = screen.getByText(`Sınıf ${idx}`);
      expect(el.className).toContain(`bg-class-${idx}/10`);
      expect(el.className).toContain(`text-class-${idx}`);
      unmount();
    }
  });
});

describe('FeeStatusBadge — Badge TÜKETİR (DURUM)', () => {
  it('paid → "Ödendi" + success token sınıfları', () => {
    render(<FeeStatusBadge status="paid" />);
    const el = screen.getByText('Ödendi');
    expect(el.className).toContain('bg-semantic-success-bg');
    expect(el.className).toContain('text-semantic-success');
  });

  it('overdue → "Gecikmiş" + danger token sınıfları', () => {
    render(<FeeStatusBadge status="overdue" />);
    const el = screen.getByText('Gecikmiş');
    expect(el.className).toContain('text-semantic-danger');
  });

  it('pending → "Beklemede" + warning token sınıfları', () => {
    render(<FeeStatusBadge status="pending" />);
    const el = screen.getByText('Beklemede');
    expect(el.className).toContain('bg-semantic-warning-bg');
    expect(el.className).toContain('text-semantic-warning');
  });

  it('partial → "Kısmi" + info token sınıfları', () => {
    render(<FeeStatusBadge status="partial" />);
    const el = screen.getByText('Kısmi');
    expect(el.className).toContain('bg-semantic-info-bg');
    expect(el.className).toContain('text-semantic-info-text');
  });

  // Görev 9 devri (Aşama 11 task-9-brief EK DEVİR) — 5. durum: 'cancelled' →
  // 'İptal' + neutral tone (mevcut 4 eşleme değişmedi, bu testler AYNEN üstte).
  it('cancelled → "İptal" + neutral token sınıfları', () => {
    render(<FeeStatusBadge status="cancelled" />);
    const el = screen.getByText('İptal');
    expect(el.className).toContain('bg-semantic-neutral-bg');
    expect(el.className).toContain('text-semantic-neutral');
  });
});

describe('AttendanceToggle — 4 segment, radiogroup semantiği, ≥48px hedef (G28 Adım 2)', () => {
  // G113 T4 — aria-label ZORUNLU prop: her toggle çocuğun adıyla adlandırılır (radiogroup adı).
  const YOKLAMA_ADI = 'Zeynep Aydın yoklaması';

  it('4 seçenek Türkçe etiketle render edilir, role=radiogroup/radio', () => {
    render(<AttendanceToggle aria-label={YOKLAMA_ADI} onChange={vi.fn()} />);
    expect(screen.getByRole('radiogroup')).toBeInTheDocument();
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(4);
    expect(screen.getByRole('radio', { name: 'Geldi' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Gelmedi' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Geç geldi' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'İzinli' })).toBeInTheDocument();
  });

  it('her segment h-12 sınıfına sahip (dokunma hedefi ≥48px, imza dolu-blok, G28 Adım 2)', () => {
    render(<AttendanceToggle aria-label={YOKLAMA_ADI} onChange={vi.fn()} />);
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio.className).toContain('h-12');
    }
  });

  it('tıklama onChange doğru değerle çağrılır', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<AttendanceToggle aria-label={YOKLAMA_ADI} onChange={onChange} />);
    await user.click(screen.getByRole('radio', { name: 'Geç geldi' }));
    expect(onChange).toHaveBeenCalledWith('late');
  });

  // G28 Adım 2 Cephe 2 — REVİZYON: iddia semantic-* tone'undan (eski Badge
  // deseni) attendance-* dolu-blok ailesine güncellendi (attendance-
  // toggle.tsx OPTIONS.checkedClass artık bunu kullanıyor — kartın kendi
  // değişikliği). Görünen davranış (aria-checked, seçili/pasif ayrımı)
  // AYNEN kaldı, yalnız beklenen sınıf adları güncellendi.
  it('seçili segment aria-checked=true ve doğru dolu-blok sınıfını taşır (present→attendance-present)', () => {
    render(<AttendanceToggle aria-label={YOKLAMA_ADI} value="present" onChange={vi.fn()} />);
    const selected = screen.getByRole('radio', { name: 'Geldi' });
    expect(selected).toHaveAttribute('aria-checked', 'true');
    expect(selected.className).toContain('bg-attendance-present');
    expect(selected.className).toContain('text-natural-on-accent');
    const other = screen.getByRole('radio', { name: 'Gelmedi' });
    expect(other).toHaveAttribute('aria-checked', 'false');
  });

  it('absent→attendance-absent, late→attendance-late, excused→attendance-excused zeminleri', () => {
    const { rerender } = render(<AttendanceToggle aria-label={YOKLAMA_ADI} value="absent" onChange={vi.fn()} />);
    const gelmedi = screen.getByRole('radio', { name: 'Gelmedi' });
    expect(gelmedi.className).toContain('bg-attendance-absent');
    expect(gelmedi.className).toContain('text-natural-on-accent');

    rerender(<AttendanceToggle aria-label={YOKLAMA_ADI} value="late" onChange={vi.fn()} />);
    const gecGeldi = screen.getByRole('radio', { name: 'Geç geldi' });
    expect(gecGeldi.className).toContain('bg-attendance-late');
    expect(gecGeldi.className).toContain('text-natural-on-accent');

    rerender(<AttendanceToggle aria-label={YOKLAMA_ADI} value="excused" onChange={vi.fn()} />);
    const izinli = screen.getByRole('radio', { name: 'İzinli' });
    expect(izinli.className).toContain('bg-attendance-excused');
    expect(izinli.className).toContain('text-natural-on-accent');
  });

  // G113 T4 — radiogroup'un erişilebilir adı: çocuk adına bağlı aria-label Root'a geçer.
  it('aria-label radiogroup\'un erişilebilir adı olur', () => {
    render(<AttendanceToggle aria-label="Ayşe Yılmaz yoklaması" onChange={vi.fn()} />);
    expect(screen.getByRole('radiogroup', { name: 'Ayşe Yılmaz yoklaması' })).toBeInTheDocument();
  });

  it('TS düzeyinde: aria-label ZORUNLU — adsız render derlenmez', () => {
    render(
      // @ts-expect-error aria-label zorunlu
      <AttendanceToggle onChange={vi.fn()} />,
    );
    // Yalnızca yukarıdaki @ts-expect-error satırının gerçekten bir hata yakaladığını (derlemenin
    // bunu reddettiğini) doğrular; çalışma zamanı davranışı önemsiz.
    expect(screen.getByRole('radiogroup')).toBeInTheDocument();
  });
});

describe('MoodPicker — 4 emoji-buton, Türkçe aria-label', () => {
  it('4 buton Türkçe aria-label ile render edilir', () => {
    render(<MoodPicker onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Mutlu' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Normal' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Üzgün' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hasta' })).toBeInTheDocument();
  });

  it('her buton size-11 sınıfına sahip (dokunma hedefi ≥44px)', () => {
    render(<MoodPicker onChange={vi.fn()} />);
    for (const btn of screen.getAllByRole('button')) {
      expect(btn.className).toContain('size-11');
    }
  });

  it('tıklama onChange doğru değerle çağrılır, seçili halka outline-natural-accent', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<MoodPicker onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Üzgün' }));
    expect(onChange).toHaveBeenCalledWith('sad' satisfies Mood);

    rerender(<MoodPicker value="sad" onChange={onChange} />);
    const selected = screen.getByRole('button', { name: 'Üzgün' });
    expect(selected.className).toContain('outline-natural-accent');
    expect(selected).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('LotteryTicket', () => {
  // Final düzeltme turu (F4) — `outcomeLabel` ÇAĞIRANDAN prop'la gelir (component
  // artık kendi Turkish sabitini TAŞIMAZ); terim gerçek ekranla (results.tsx)
  // AYNI: placed→"Asil", waitlist→"Yedek" (eski "Yerleşti" TERK EDİLDİ).
  it('placed → "Asil · Sıra N" + success token sınıfı', () => {
    render(<LotteryTicket childName="Elif Aydın" outcome="placed" outcomeLabel="Asil" rankLabel="Sıra 4" />);
    const badge = screen.getByText('Asil · Sıra 4');
    expect(badge.className).toContain('text-semantic-success');
    expect(screen.getByText('Elif Aydın')).toBeInTheDocument();
  });

  it('waitlist → "Yedek · Sıra N" + warning token sınıfı', () => {
    render(<LotteryTicket childName="Emre Öztürk" outcome="waitlist" outcomeLabel="Yedek" rankLabel="Sıra 12" />);
    const badge = screen.getByText('Yedek · Sıra 12');
    expect(badge.className).toContain('text-semantic-warning');
  });

  // G41 Kura v2 Görev 16 — rankLabel artık ÇAĞIRANDAN gelen HERHANGİ bir
  // metin olabilir (component "Sıra" sözcüğünü ARTIK KENDİSİ ÜRETMEZ).
  it('rankLabel serbest metindir — component "Sıra" sözcüğünü kendisi eklemez', () => {
    render(<LotteryTicket childName="Ada Kaya" outcome="placed" outcomeLabel="Asil" rankLabel="1. sırada" />);
    expect(screen.getByText('Asil · 1. sırada')).toBeInTheDocument();
  });
});
