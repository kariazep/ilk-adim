// apps/web/tests/features/gorevler-checklist.test.tsx
// G30 Faz 3 inceleme KÜÇÜK-2 — "Bugünkü Görevler" işaretlerinin İstanbul
// gece yarısını geçince (`anahtar` değişince) sıfırlandığını kanıtlar.
// Düzeltmeden ÖNCE: `useState` initializer'ı yalnız İLK mount'ta okurdu,
// `anahtar` değişse bile state ESKİ günün işaretlerini taşırdı (id'ler
// tarih-bağımsız sabit string'ler olduğundan dünün işareti bugünün AYNI
// maddesini de "tamamlanmış" gösterirdi). Düzeltme: `anahtar` değişince
// bir `useEffect` state'i storage'dan YENİDEN okur.
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GorevlerChecklist } from '../../src/features/dashboard/components/gorevler-checklist';
import { DASHBOARD_METIN } from '../../src/features/dashboard/messages';

// İstanbul'da AÇIKÇA farklı iki takvim günü (UTC+3, Ağustos'ta yaz saati
// uygulanmaz) — 19 Ağustos 23:00 vs. 20 Ağustos 11:00.
const GUN_1 = new Date('2026-08-19T20:00:00.000Z');
const GUN_2 = new Date('2026-08-20T08:00:00.000Z');

beforeEach(() => {
  localStorage.clear();
  cleanup();
});

describe('GorevlerChecklist — anahtar (gün) değişince işaretler sıfırlanır (KÜÇÜK-2)', () => {
  it('bir maddeyi işaretle → gün değişsin (rerender) → işaret KALKMIŞ olmalı', async () => {
    const user = userEvent.setup();
    const veri = { mazeret: 1 };

    const { rerender } = render(
      <GorevlerChecklist orgId="org-1" veri={veri} raporsuzSinifSayisi={0} bugun={GUN_1} />,
    );

    const madde1 = screen.getByText(DASHBOARD_METIN.yonetici.gorevler.madde.mazeret(1));
    const kutu1 = screen.getByRole('checkbox');
    expect(kutu1).not.toBeChecked();

    await user.click(kutu1);
    expect(kutu1).toBeChecked();
    expect(madde1).toHaveClass('line-through');
    // Gün-1 anahtarına gerçekten yazıldığını doğrula (dolaylı — doğrudan
    // localStorage okuması, uygulamanın KENDİ anahtar biçimini AYNEN taklit
    // etmez, yalnız BİR kaydın var olduğunu doğrular).
    expect(localStorage.getItem('anaokulu.gorevler.org-1.2026-08-19')).toBe('["mazeret"]');

    // Aynı bileşen, aynı `veri` (sunucudaki sayaç HÂLÂ 1 — sıfırlanmadı),
    // yalnız `bugun` bir sonraki İstanbul gününe geçti.
    rerender(<GorevlerChecklist orgId="org-1" veri={veri} raporsuzSinifSayisi={0} bugun={GUN_2} />);

    const madde2 = screen.getByText(DASHBOARD_METIN.yonetici.gorevler.madde.mazeret(1));
    const kutu2 = screen.getByRole('checkbox');
    expect(kutu2).not.toBeChecked();
    expect(madde2).not.toHaveClass('line-through');
  });

  it('gün-2\'de işaretlenen madde, tekrar gün-1\'e dönülünce gün-1\'in KENDİ kaydını korur', async () => {
    const user = userEvent.setup();
    const veri = { mazeret: 1 };

    const { rerender } = render(
      <GorevlerChecklist orgId="org-1" veri={veri} raporsuzSinifSayisi={0} bugun={GUN_1} />,
    );
    await user.click(screen.getByRole('checkbox'));
    expect(screen.getByRole('checkbox')).toBeChecked();

    rerender(<GorevlerChecklist orgId="org-1" veri={veri} raporsuzSinifSayisi={0} bugun={GUN_2} />);
    expect(screen.getByRole('checkbox')).not.toBeChecked();

    // Gün-1'e GERİ dönüş — o günün kaydı hâlâ localStorage'da durur, useEffect
    // onu yeniden okumalı (yalnız İLERİ değil, HER anahtar değişiminde okur).
    rerender(<GorevlerChecklist orgId="org-1" veri={veri} raporsuzSinifSayisi={0} bugun={GUN_1} />);
    expect(screen.getByRole('checkbox')).toBeChecked();
  });
});
