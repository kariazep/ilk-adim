// apps/web/tests/ui/group4b.test.tsx
// Grup 4b — DropdownMenu · Tooltip · Toast (sonner) (teknik-mimari.md §9.3/§9.4).
// jsdom notu: Radix Tooltip'in pointer (hover) olayları jsdom'da sınırlı —
// `user.hover` yerine klavye odağı (`user.tab`) ile tetikleniyor (brief §5).
// sonner jsdom'da gerçek DOM'a render eder; `findByText` ile mesaj aranır.
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '../../src/components/ui/dropdown-menu';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '../../src/components/ui/tooltip';
import { Toaster, toast } from '../../src/components/ui/toast';
import { Button } from '../../src/components/ui/button';

function TestMenu({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button>İşlemler</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>Çocuk Kaydı</DropdownMenuLabel>
        <DropdownMenuItem onSelect={onEdit}>Düzenle</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled onSelect={onDelete}>
          Sil (devre dışı)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

describe('DropdownMenu', () => {
  it('trigger tıklanınca içerik (item’lar) görünür', async () => {
    const user = userEvent.setup();
    render(<TestMenu onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'İşlemler' }));

    expect(await screen.findByRole('menu')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Düzenle' })).toBeInTheDocument();
  });

  it('item tıklanınca onSelect çağrılır ve menü kapanır', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    render(<TestMenu onEdit={onEdit} onDelete={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'İşlemler' }));
    const item = await screen.findByRole('menuitem', { name: 'Düzenle' });
    await user.click(item);

    expect(onEdit).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
  });

  it('disabled item tıklanamaz (onSelect ÇAĞRILMAZ, menü açık kalır)', async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(<TestMenu onEdit={vi.fn()} onDelete={onDelete} />);

    await user.click(screen.getByRole('button', { name: 'İşlemler' }));
    const disabledItem = await screen.findByRole('menuitem', { name: 'Sil (devre dışı)' });
    expect(disabledItem).toHaveAttribute('data-disabled');

    await user.click(disabledItem);
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });

  it('Content token sınıfları: shadow-popover · rounded-2xl · raised yüzey · border', async () => {
    const user = userEvent.setup();
    render(<TestMenu onEdit={vi.fn()} onDelete={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'İşlemler' }));
    const menu = await screen.findByRole('menu');
    expect(menu.className).toContain('shadow-popover');
    expect(menu.className).toContain('rounded-2xl');
    expect(menu.className).toContain('bg-natural-surface-raised');
    // G17 T09 — popover kenarlığı border-subtle → border: açık temada iki
    // token aynı değerde, koyu temada panel 3.02:1 ile ayrışır.
    expect(menu.className).toContain('border-natural-border ');
  });
});

describe('Tooltip', () => {
  it('trigger klavye odağı alınca içerik görünür (jsdom: hover yerine focus)', async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider delayDuration={0}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button>Bilgi</Button>
          </TooltipTrigger>
          <TooltipContent>Yardım metni burada</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );
    expect(screen.queryByText('Yardım metni burada')).not.toBeInTheDocument();

    await user.tab();
    expect(screen.getByRole('button', { name: 'Bilgi' })).toHaveFocus();

    const content = await screen.findByText('Yardım metni burada');
    expect(content).toBeInTheDocument();
    expect(content.className).toContain('bg-natural-text');
    expect(content.className).toContain('text-natural-surface-raised');
  });
});

describe('Toast (sonner)', () => {
  it('toast.success çağrısı sonrası mesaj Toaster DOM’unda görünür ve success token sınıfları uygulanır', async () => {
    render(<Toaster />);
    toast.success('Kaydedildi');

    const message = await screen.findByText('Kaydedildi');
    expect(message).toBeInTheDocument();

    const toastEl = document.querySelector('[data-sonner-toast][data-type="success"]');
    expect(toastEl).not.toBeNull();
    expect(toastEl?.className).toContain('bg-semantic-success-bg');
    expect(toastEl?.className).toContain('text-semantic-success');
  });

  it('toast.error çağrısı sonrası error token sınıfları uygulanır', async () => {
    render(<Toaster />);
    toast.error('Bir şeyler ters gitti');

    await screen.findByText('Bir şeyler ters gitti');
    const toastEl = document.querySelector('[data-sonner-toast][data-type="error"]');
    expect(toastEl).not.toBeNull();
    expect(toastEl?.className).toContain('bg-semantic-danger');
    expect(toastEl?.className).toContain('text-semantic-danger');
  });

  it('toast.info çağrısı sonrası info token sınıfları uygulanır', async () => {
    render(<Toaster />);
    toast.info('Bilgilendirme mesajı');

    await screen.findByText('Bilgilendirme mesajı');
    const toastEl = document.querySelector('[data-sonner-toast][data-type="info"]');
    expect(toastEl).not.toBeNull();
    expect(toastEl?.className).toContain('bg-semantic-info-bg');
    expect(toastEl?.className).toContain('text-semantic-info-text');
  });
});
