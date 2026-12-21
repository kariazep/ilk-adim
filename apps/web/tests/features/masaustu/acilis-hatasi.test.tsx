// apps/web/tests/features/masaustu/acilis-hatasi.test.tsx
// Y8-1 kartı A2, A3, AH-2 — `AcilisHatasi` (kapı sayfasında arka uç açılamayınca çizilen ekran). Üç nedenin metni
// kartın A3 tablosuyla BİREBİR; sayfanın tek `h1`'i başlıktır. "Tanılama dosyası kaydet" `kopru.tanilamaKaydet()`
// çağırır: kaydedildi → `role="status"` içinde başarı metni · hata ya da fırlatma → `role="alert"` · vazgeçildi → hiçbir
// şey. Beklerken düğme yükleniyor durumundadır (ikinci tık çağrı üretmez). "Kapat" verilen işlevi bir kez çağırır.
import { describe, it, expect, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { AcilisHataNedeni, KaydetSonucu } from '@shared/masaustu-kopru';
import { AcilisHatasi } from '../../../src/features/masaustu/acilis-hatasi';

const BASLIK = 'İLK ADIM açılamadı';
const DESTEK =
  'Sorun sürerse tanılama dosyasını kaydedip destek aldığınız kişiye iletin. Dosyada öğrenci, veli ya da okul bilgisi bulunmaz.';
const KAYDEDILDI = 'Tanılama dosyası kaydedildi.';
const HATA = 'Tanılama dosyası oluşturulamadı. Lütfen tekrar deneyin.';

const NEDEN_METNI: Record<AcilisHataNedeni, string> = {
  veritabani: 'Veritabanı başlatılamadı. Bilgisayarı yeniden başlatıp uygulamayı tekrar açın.',
  sirlar:
    'Uygulamanın güvenlik anahtarları okunamadı. Uygulama bu bilgisayarda başka bir Windows kullanıcısıyla kurulmuş olabilir.',
  'veri-koku-kullanimda':
    'İLK ADIM zaten çalışıyor ya da düzgün kapanmadı. Uygulamayı kapatın, birkaç saniye bekleyip yeniden açın.',
  // Y8-3 kartı P3-5 (G9): migration öncesi yedek alınamadı.
  yedek: 'Program güncellenirken yedek alınamadı. Verilerinize dokunulmadı.',
  // Y8-5 kartı G17 (GN-44): veri programın başka bir sürümüyle oluşturulmuş.
  'kume-surumu':
    'Verileriniz İLK ADIM\'ın başka bir sürümüyle oluşturulmuş; bu sürüm onları açamaz. Verilerinize dokunulmadı. Önceki sürümü yeniden kurun ya da verilerinizi yedekten geri yükleyin.',
};

function sahteKopru(kaydet: () => Promise<KaydetSonucu>) {
  return {
    tanilamaKaydet: vi.fn(kaydet),
    geriYuklemeyeGec: vi.fn(async () => true),
    oncekiVeriyeDon: vi.fn(async () => true),
  };
}

// Yükleniyorken düğmenin erişilebilir adına `UI_METIN.button.yukleniyor` da eklenir; ad içerikle aranır.
function kaydetDugmesi() {
  return screen.getByRole('button', { name: /Tanılama dosyası kaydet/ });
}

function kapatDugmesi() {
  return screen.getByRole('button', { name: 'Kapat' });
}

describe('AcilisHatasi — metinler', () => {
  it.each(Object.entries(NEDEN_METNI) as Array<[AcilisHataNedeni, string]>)(
    'AH-2 — %s: başlık tek h1, neden ve destek metni birebir, iki düğme',
    (neden, metin) => {
      render(<AcilisHatasi neden={neden} kopru={sahteKopru(async () => ({ durum: 'vazgecildi' }))} kapat={vi.fn()} />);
      const basliklar = screen.getAllByRole('heading', { level: 1 });
      expect(basliklar).toHaveLength(1);
      expect(basliklar[0]).toHaveTextContent(BASLIK);
      expect(screen.getByText(metin)).toBeInTheDocument();
      for (const [baska, baskaMetin] of Object.entries(NEDEN_METNI)) {
        if (baska !== neden) expect(screen.queryByText(baskaMetin)).not.toBeInTheDocument();
      }
      expect(screen.getByText(DESTEK)).toBeInTheDocument();
      expect(kaydetDugmesi()).toBeEnabled();
      expect(kapatDugmesi()).toBeEnabled();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.queryByText(KAYDEDILDI)).not.toBeInTheDocument();
    },
  );
});

describe('AcilisHatasi — tanılama dosyası', () => {
  it('AH-2 — kaydedildi: köprü bir kez çağrılır, sonuç role="status" içinde yazılır', async () => {
    const kopru = sahteKopru(async () => ({ durum: 'kaydedildi' }));
    const user = userEvent.setup();
    render(<AcilisHatasi neden="veritabani" kopru={kopru} kapat={vi.fn()} />);
    await user.click(kaydetDugmesi());
    const ileti = await screen.findByText(KAYDEDILDI);
    expect(ileti.closest('[role="status"]')).not.toBeNull();
    expect(kopru.tanilamaKaydet).toHaveBeenCalledTimes(1);
    expect(kopru.tanilamaKaydet).toHaveBeenCalledWith();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('AH-2 — vazgeçildi: hiçbir ileti yazılmaz, düğme yeniden kullanılabilir', async () => {
    const kopru = sahteKopru(async () => ({ durum: 'vazgecildi' }));
    const user = userEvent.setup();
    render(<AcilisHatasi neden="sirlar" kopru={kopru} kapat={vi.fn()} />);
    await user.click(kaydetDugmesi());
    await waitFor(() => expect(kaydetDugmesi()).toBeEnabled());
    expect(kopru.tanilamaKaydet).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(KAYDEDILDI)).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each<[string, () => Promise<KaydetSonucu>]>([
    ['hata sonucu', async () => ({ durum: 'hata' })],
    ['köprü hata fırlatıyor', async () => Promise.reject(new Error('kopru'))],
  ])('AH-2 — %s: hata role="alert" içinde yazılır', async (_ad, kaydet) => {
    const kopru = sahteKopru(kaydet);
    const user = userEvent.setup();
    render(<AcilisHatasi neden="veri-koku-kullanimda" kopru={kopru} kapat={vi.fn()} />);
    await user.click(kaydetDugmesi());
    expect(await screen.findByRole('alert')).toHaveTextContent(HATA);
    expect(screen.queryByText(KAYDEDILDI)).not.toBeInTheDocument();
    expect(kaydetDugmesi()).toBeEnabled();
  });

  it('AH-2 — yeni deneme önceki sonucu siler: hatadan sonra kaydedildi gelince alert kalkar', async () => {
    const sonuclar: KaydetSonucu[] = [{ durum: 'hata' }, { durum: 'kaydedildi' }];
    const kopru = sahteKopru(async () => sonuclar.shift()!);
    const user = userEvent.setup();
    render(<AcilisHatasi neden="veritabani" kopru={kopru} kapat={vi.fn()} />);
    await user.click(kaydetDugmesi());
    await screen.findByRole('alert');
    await user.click(kaydetDugmesi());
    await screen.findByText(KAYDEDILDI);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(kopru.tanilamaKaydet).toHaveBeenCalledTimes(2);
  });

  it('AH-2 — beklerken düğme yükleniyor durumundadır; ikinci tık çağrı üretmez', async () => {
    let bitir!: (sonuc: KaydetSonucu) => void;
    const kopru = sahteKopru(
      () =>
        new Promise((coz) => {
          bitir = coz;
        }),
    );
    const user = userEvent.setup();
    render(<AcilisHatasi neden="veritabani" kopru={kopru} kapat={vi.fn()} />);
    await user.click(kaydetDugmesi());
    expect(kaydetDugmesi()).toBeDisabled();
    expect(kaydetDugmesi()).toHaveAttribute('aria-busy', 'true');
    await user.click(kaydetDugmesi());
    expect(kopru.tanilamaKaydet).toHaveBeenCalledTimes(1);
    await act(async () => bitir({ durum: 'kaydedildi' }));
    await waitFor(() => expect(kaydetDugmesi()).toBeEnabled());
    expect(screen.getByText(KAYDEDILDI)).toBeInTheDocument();
  });
});

// Y8-4 kartı P3 iş 4, G8, G18, GE-5.
describe('AcilisHatasi — geri yükleme ve önceki verilere dönüş (GE-5)', () => {
  const GERI = 'Yedekten geri yükle';
  const ONCEKI = 'Önceki verilere dön';
  const G18 =
    'Bu hata güncellemeden sonra başladıysa önceki sürümü yeniden kurun; verileriniz güncellemeden önceki hâlindedir. Yine açılmazsa güncellemeden önce alınan yedeği geri yükleyin.';

  function ciz(geriYuklenebilir: boolean, oncekiVeri: boolean, neden: AcilisHataNedeni = 'veritabani') {
    const kopru = sahteKopru(async () => ({ durum: 'vazgecildi' }));
    const onGecildi = vi.fn();
    const user = userEvent.setup();
    render(
      <AcilisHatasi
        neden={neden}
        geriYuklenebilir={geriYuklenebilir}
        oncekiVeri={oncekiVeri}
        kopru={kopru}
        onGecildi={onGecildi}
        kapat={vi.fn()}
      />,
    );
    return { kopru, onGecildi, user };
  }

  it.each([
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ])('GE-5 — geriYuklenebilir %s, oncekiVeri %s: düğme yalnız kendi bayrağı doğruyken', (geri, onceki) => {
    ciz(geri, onceki);
    expect(screen.queryAllByRole('button', { name: GERI })).toHaveLength(geri ? 1 : 0);
    expect(screen.queryAllByRole('button', { name: ONCEKI })).toHaveLength(onceki ? 1 : 0);
  });

  it.each(Object.keys(NEDEN_METNI) as AcilisHataNedeni[])('GE-5 — %s: güncelleme notu yalnız veritabani nedeninde', (neden) => {
    ciz(false, false, neden);
    expect(screen.queryAllByText(G18)).toHaveLength(neden === 'veritabani' ? 1 : 0);
  });

  it('GE-5 — "Yedekten geri yükle" köprüden geçer; açılmazsa uyarı', async () => {
    const { kopru, onGecildi, user } = ciz(true, false);
    kopru.geriYuklemeyeGec.mockResolvedValueOnce(false);
    await user.click(screen.getByRole('button', { name: GERI }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Geri yükleme ekranı açılamadı');
    expect(onGecildi).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: GERI }));
    await waitFor(() => expect(onGecildi).toHaveBeenCalledTimes(1));
    expect(kopru.oncekiVeriyeDon).not.toHaveBeenCalled();
  });

  it('GE-5 — "Önceki verilere dön" önce sorar; onaylanınca tek çağrı', async () => {
    const { kopru, onGecildi, user } = ciz(false, true);
    let bitir!: (v: boolean) => void;
    kopru.oncekiVeriyeDon.mockImplementation(() => new Promise<boolean>((coz) => (bitir = coz)));
    await user.click(screen.getByRole('button', { name: ONCEKI }));
    const pencere = screen.getByRole('dialog', { name: 'Önceki verilere dönülsün mü?' });
    expect(kopru.oncekiVeriyeDon).not.toHaveBeenCalled();
    await user.dblClick(within(pencere).getByRole('button', { name: ONCEKI }));
    expect(kopru.oncekiVeriyeDon).toHaveBeenCalledTimes(1);
    expect(onGecildi).not.toHaveBeenCalled();
    await act(async () => bitir(true));
    expect(onGecildi).toHaveBeenCalledTimes(1);
  });

  it.each<[string, () => Promise<boolean>]>([
    ['false dönerse', async () => false],
    ['fırlatırsa', async () => Promise.reject(new Error('kanal'))],
  ])('GE-5 — dönüş %s uyarı yazılır, düğme yeniden kullanılabilir', async (_ad, don) => {
    const { kopru, onGecildi, user } = ciz(false, true);
    kopru.oncekiVeriyeDon.mockImplementation(don);
    await user.click(screen.getByRole('button', { name: ONCEKI }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: ONCEKI }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Önceki verilere dönülemedi');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: ONCEKI })).toBeEnabled();
    expect(onGecildi).not.toHaveBeenCalled();
  });
});

describe('AcilisHatasi — Kapat', () => {
  it('AH-2 — "Kapat" verilen işlevi bir kez çağırır, tanılama köprüsüne dokunmaz', async () => {
    const kopru = sahteKopru(async () => ({ durum: 'vazgecildi' }));
    const kapat = vi.fn();
    const user = userEvent.setup();
    render(<AcilisHatasi neden="sirlar" kopru={kopru} kapat={kapat} />);
    await user.click(kapatDugmesi());
    expect(kapat).toHaveBeenCalledTimes(1);
    expect(kopru.tanilamaKaydet).not.toHaveBeenCalled();
  });

  it('AH-2 — işlev verilmezse "Kapat" pencereyi kapatır (window.close)', async () => {
    const kapatCasusu = vi.spyOn(window, 'close').mockImplementation(() => undefined);
    try {
      const user = userEvent.setup();
      render(<AcilisHatasi neden="veritabani" kopru={sahteKopru(async () => ({ durum: 'vazgecildi' }))} />);
      await user.click(kapatDugmesi());
      expect(kapatCasusu).toHaveBeenCalledTimes(1);
    } finally {
      kapatCasusu.mockRestore();
    }
  });
});
