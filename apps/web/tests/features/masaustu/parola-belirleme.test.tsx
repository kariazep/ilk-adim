// apps/web/tests/features/masaustu/parola-belirleme.test.tsx
// Y6-6 kartı A7, G5, G7 — ParolaBelirleme: iki parola alanı → `parolaHazirla`; dönen kurtarma anahtarı bir kez
// gösterilir; onay kutusu işaretlenmeden "Devam" kapalı → `parolaOnayla`. Anahtar yalnız bileşen durumunda tutulur.
import { createRef } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ParolaHazirlamaSonucu } from '@shared/masaustu-kopru';
import { ParolaBelirleme } from '../../../src/features/masaustu/parola-belirleme';
import { ParolaAlani } from '../../../src/features/masaustu/kurtarma-formu';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';

const P = MASAUSTU_METIN.parola;
const K = MASAUSTU_METIN.kurtarmaAnahtari;
// Atılabilir test değerleri (ürün dışında anlamı yok).
const ANAHTAR = 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01';
const PAROLA = 'deneme parolası 1';

type Hazirla = (parola: string) => Promise<ParolaHazirlamaSonucu>;

function kur({
  hazirla = vi.fn<Hazirla>(async () => ({ tamam: true, kurtarmaAnahtari: ANAHTAR })),
  onayla = vi.fn(async () => true),
}: { hazirla?: Hazirla; onayla?: () => Promise<boolean> } = {}) {
  const hazirlaSahte = vi.fn(hazirla);
  const onaylaSahte = vi.fn(onayla);
  const onOnaylandi = vi.fn();
  const user = userEvent.setup();
  render(<ParolaBelirleme hazirla={hazirlaSahte} onayla={onaylaSahte} onOnaylandi={onOnaylandi} />);
  return { user, hazirla: hazirlaSahte, onayla: onaylaSahte, onOnaylandi };
}

async function parolalariYaz(user: ReturnType<typeof userEvent.setup>, parola: string, tekrar = parola) {
  await user.type(screen.getByLabelText(P.parola, { selector: 'input' }), parola);
  await user.type(screen.getByLabelText(P.parolaTekrar, { selector: 'input' }), tekrar);
}

function kaydetDugmesi() {
  return screen.getByRole('button', { name: new RegExp(P.kaydet) });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ParolaBelirleme', () => {
  it('başlık, açıklama ve iki parola alanı görünür', () => {
    kur();
    expect(screen.getByRole('heading', { level: 1, name: P.baslik })).toBeInTheDocument();
    expect(screen.getByText(P.aciklama)).toBeInTheDocument();
    expect(screen.getByText(P.parolaAciklama(8))).toBeInTheDocument();
    expect(screen.getAllByLabelText(P.goster)).toHaveLength(2);
  });

  it('7 karakter: kisa(8) metni, köprü çağrılmaz', async () => {
    const { user, hazirla } = kur();
    await parolalariYaz(user, '1234567');
    await user.click(kaydetDugmesi());
    expect(await screen.findByText(P.kisa(8))).toBeInTheDocument();
    expect(hazirla).not.toHaveBeenCalled();
  });

  it('farklı tekrar: eslesmiyor metni, köprü çağrılmaz', async () => {
    const { user, hazirla } = kur();
    await parolalariYaz(user, PAROLA, `${PAROLA}x`);
    await user.click(kaydetDugmesi());
    expect(await screen.findByText(P.eslesmiyor)).toBeInTheDocument();
    expect(hazirla).not.toHaveBeenCalled();
  });

  it('geçerli giriş: parolaHazirla bir kez ve boşluklar kırpılmadan; anahtar ekranda, Devam onaysız kapalı', async () => {
    const { user, hazirla, onayla, onOnaylandi } = kur();
    await parolalariYaz(user, ` ${PAROLA} `);
    await user.click(kaydetDugmesi());

    expect(hazirla).toHaveBeenCalledTimes(1);
    expect(hazirla).toHaveBeenCalledWith(` ${PAROLA} `);
    expect(await screen.findByRole('heading', { level: 1, name: K.baslik })).toBeInTheDocument();
    expect(screen.getByTestId('kurtarma-anahtari')).toHaveTextContent(ANAHTAR);
    expect(screen.getByText(K.uyari)).toBeInTheDocument();

    const devam = screen.getByRole('button', { name: new RegExp(K.devam) });
    expect(devam).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: K.onay }));
    expect(devam).toBeEnabled();
    await user.click(devam);
    expect(onayla).toHaveBeenCalledTimes(1);
    expect(onOnaylandi).toHaveBeenCalledTimes(1);
  });

  it('parolaOnayla false: hata metni alert içinde ve parola alanlarına dönülür', async () => {
    const { user, onOnaylandi } = kur({ onayla: async () => false });
    await parolalariYaz(user, PAROLA);
    await user.click(kaydetDugmesi());
    await user.click(await screen.findByRole('checkbox', { name: K.onay }));
    await user.click(screen.getByRole('button', { name: new RegExp(K.devam) }));

    expect(await screen.findByRole('alert')).toHaveTextContent(P.hata);
    expect(screen.getByRole('heading', { level: 1, name: P.baslik })).toBeInTheDocument();
    expect(screen.queryByTestId('kurtarma-anahtari')).not.toBeInTheDocument();
    expect(onOnaylandi).not.toHaveBeenCalled();
  });

  it('parolaHazirla hata dönerse ya da fırlatırsa hata metni alert içinde', async () => {
    const { user } = kur({ hazirla: async () => ({ tamam: false, hata: 'bilinmeyen' }) });
    await parolalariYaz(user, PAROLA);
    await user.click(kaydetDugmesi());
    expect(await screen.findByRole('alert')).toHaveTextContent(P.hata);
  });

  it('parolaHazirla fırlatırsa hata metni alert içinde', async () => {
    const { user } = kur({
      hazirla: async () => {
        throw new Error('kanal');
      },
    });
    await parolalariYaz(user, PAROLA);
    await user.click(kaydetDugmesi());
    expect(await screen.findByRole('alert')).toHaveTextContent(P.hata);
  });

  it('çift tıklama: parolaHazirla tek kez çağrılır', async () => {
    let coz: (s: ParolaHazirlamaSonucu) => void = () => {};
    const { user, hazirla } = kur({ hazirla: () => new Promise((r) => (coz = r)) });
    await parolalariYaz(user, PAROLA);
    await user.dblClick(kaydetDugmesi());
    expect(hazirla).toHaveBeenCalledTimes(1);
    coz({ tamam: true, kurtarmaAnahtari: ANAHTAR });
    expect(await screen.findByRole('heading', { level: 1, name: K.baslik })).toBeInTheDocument();
  });

  it('Devam çift tıklama: parolaOnayla tek kez çağrılır', async () => {
    let coz: (b: boolean) => void = () => {};
    const { user, onayla } = kur({ onayla: () => new Promise((r) => (coz = r)) });
    await parolalariYaz(user, PAROLA);
    await user.click(kaydetDugmesi());
    await user.click(await screen.findByRole('checkbox', { name: K.onay }));
    await user.dblClick(screen.getByRole('button', { name: new RegExp(K.devam) }));
    expect(onayla).toHaveBeenCalledTimes(1);
    coz(true);
  });

  it('"Kopyala" anahtarı panoya yazar ve kopyalandı bildirimi görünür', async () => {
    const { user } = kur();
    await parolalariYaz(user, PAROLA);
    await user.click(kaydetDugmesi());
    await user.click(await screen.findByRole('button', { name: K.kopyala }));
    expect(await navigator.clipboard.readText()).toBe(ANAHTAR);
    expect(screen.getByRole('status')).toHaveTextContent(K.kopyalandi);
  });

  it('anahtar localStorage / sessionStorage’a yazılmaz', async () => {
    const yerel = vi.spyOn(Storage.prototype, 'setItem');
    const { user } = kur();
    await parolalariYaz(user, PAROLA);
    await user.click(kaydetDugmesi());
    await screen.findByTestId('kurtarma-anahtari');
    for (const cagri of yerel.mock.calls) {
      expect(String(cagri[1])).not.toContain(ANAHTAR);
      expect(String(cagri[1])).not.toContain(ANAHTAR.replaceAll('-', ''));
    }
    expect(window.location.href).not.toContain(ANAHTAR);
  });
});

// Lider kararı G21 — kapı sayfası `features/auth`u (dolayısıyla supabase-js'i) çekmesin diye yerel parola alanı.
describe('ParolaAlani', () => {
  it('gizli başlar; göster / gizle düğmesi aria-label ve aria-pressed taşır', async () => {
    const user = userEvent.setup();
    render(<ParolaAlani aria-label="alan" autoComplete="current-password" />);
    const alan = screen.getByLabelText('alan');
    expect(alan).toHaveAttribute('type', 'password');
    expect(alan).toHaveAttribute('autocomplete', 'current-password');
    const dugme = screen.getByRole('button', { name: P.goster });
    expect(dugme).toHaveAttribute('aria-pressed', 'false');
    expect(dugme).toHaveAttribute('type', 'button');
    await user.click(dugme);
    expect(alan).toHaveAttribute('type', 'text');
    const gizle = screen.getByRole('button', { name: P.gizle });
    expect(gizle).toHaveAttribute('aria-pressed', 'true');
    await user.click(gizle);
    expect(alan).toHaveAttribute('type', 'password');
  });

  it('ref girdi öğesine iletilir', () => {
    const ref = createRef<HTMLInputElement>();
    render(<ParolaAlani ref={ref} aria-label="alan" />);
    expect(ref.current).toBe(screen.getByLabelText('alan'));
  });
});
