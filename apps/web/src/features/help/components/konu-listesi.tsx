import { useEffect } from 'react';
import { Search } from 'lucide-react';
import { Link } from 'react-router';
import { AcilirSatir } from '../../../components/ui/acilir-satir';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { YolTarifi } from '../../../components/ui/yol-tarifi';
import type { YardimGrubu } from '../api';
import { YARDIM_METIN } from '../messages';

// features/help/components/konu-listesi.tsx — Yardım Merkezi'nin konu listesi:
// arama kutusu + grup başlıkları + her konu için bir AcilirSatir. Arama metni
// DENETİMLİDİR; arama, açık konu ve odak isteği routes/help.tsx'ten gelir
// (açık konu adres parametrelerinden — `?konu=` / `?ekran=`). Arama konunun
// başlığına, özetine, ekran adına ve anahtar sözcüklerine bakar.
//
// Odak isteği: sayfa, sağ sütundaki bir sık sorulan soru seçilince `{ konuId }`
// nesnesi yazar (her seçimde YENİ nesne). Odak, konu GERÇEKTEN açık olduğunda
// başlık düğmesine geçer — adres güncellemesi ayrı bir işlemede işlendiğinden
// etki hem isteğe hem açık konuya bağlıdır. İlk çizimde ve derin bağlantıyla
// açılışta istek yoktur (odak taşınmaz).
export interface KonuListesiProps {
  gruplar: YardimGrubu[];
  arama: string;
  onAramaDegisti: (deger: string) => void;
  acikKonu: string | null;
  onAcikKonu: (id: string | null) => void;
  odakIstegi: { konuId: string } | null;
}

export function KonuListesi({ gruplar, arama, onAramaDegisti, acikKonu, onAcikKonu, odakIstegi }: KonuListesiProps) {
  const aranan = arama.trim().toLocaleLowerCase('tr');

  const suzulmusGruplar = gruplar
    .map((grup) => ({
      baslik: grup.baslik,
      konular: grup.konular.filter(
        (konu) =>
          !aranan ||
          `${konu.baslik} ${konu.ozet} ${konu.ekran.etiket} ${konu.anahtarlar.join(' ')}`
            .toLocaleLowerCase('tr')
            .includes(aranan),
      ),
    }))
    .filter((grup) => grup.konular.length > 0);

  const hicSonucYok = suzulmusGruplar.length === 0;

  // Görsel kaydırma — jsdom'da scrollIntoView tanımsız olabilir, opsiyonel
  // çağrı bu yüzden GEREKLİ.
  useEffect(() => {
    if (!acikKonu) return;
    document.getElementById(`konu-${acikKonu}-icerik`)?.scrollIntoView?.({ block: 'nearest' });
  }, [acikKonu]);

  // Odak: başlık düğmesi, içerik kimliğini `aria-controls` ile gösteren düğmedir
  // (AcilirSatir yazar). Kimlik seçiciye gömülmez — adres parametresinden gelen
  // değer geçersiz seçici üretmesin.
  useEffect(() => {
    if (!odakIstegi || odakIstegi.konuId !== acikKonu) return;
    const icerikId = `konu-${acikKonu}-icerik`;
    Array.from(document.querySelectorAll<HTMLElement>('[aria-controls]'))
      .find((dugme) => dugme.getAttribute('aria-controls') === icerikId)
      ?.focus();
  }, [odakIstegi, acikKonu]);

  return (
    <div role="region" aria-label={YARDIM_METIN.konular.baslik} className="flex min-w-0 flex-col gap-6">
      <div className="relative max-w-sm">
        <Search
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-natural-text-muted"
        />
        <Input
          type="search"
          value={arama}
          onChange={(e) => onAramaDegisti(e.target.value)}
          placeholder={YARDIM_METIN.konular.ara}
          aria-label={YARDIM_METIN.konular.ara}
          className="pl-9"
        />
      </div>

      {hicSonucYok ? (
        <p className="text-body text-natural-text-secondary">{YARDIM_METIN.konular.bos}</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {suzulmusGruplar.map((grup) => (
            <section key={grup.baslik} className="flex min-w-0 flex-col gap-1">
              {/* h2 — sayfa h1'inden sonraki İLK başlık kademesi (yan-sutun.tsx
                  İLE AYNI ilke; h3 seviye atlardı). */}
              <h2 className="border-b-2 border-path-done pb-1.5 text-body font-semibold text-natural-text">
                {grup.baslik}
              </h2>
              {grup.konular.map((konu) => (
                <AcilirSatir
                  key={konu.id}
                  id={`konu-${konu.id}`}
                  baslik={konu.baslik}
                  acik={acikKonu === konu.id}
                  onAcikDegisti={(acik) => onAcikKonu(acik ? konu.id : null)}
                  baslikSeviyesi="h3"
                >
                  <div className="flex flex-col items-start gap-3">
                    <p className="max-w-prose text-body text-natural-text-secondary">{konu.ozet}</p>
                    <YolTarifi
                      adimlar={konu.adimlar}
                      varisEtiketi={YARDIM_METIN.konular.varis}
                      varis={
                        <Button asChild size="sm">
                          <Link to={konu.ekran.yol}>{YARDIM_METIN.konular.ekraniAc(konu.ekran.etiket)}</Link>
                        </Button>
                      }
                    />
                  </div>
                </AcilirSatir>
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
