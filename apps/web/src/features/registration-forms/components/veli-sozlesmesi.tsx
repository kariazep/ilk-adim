// features/registration-forms/components/veli-sozlesmesi.tsx — G46 Dalga C
// Görev C1 Adım 4. Yönetmelik EK-2 Okul Öncesi Veli Sözleşme Örneği (RG-14/10/
// 2023-32339) birebir; maddeler `sozlesmeMaddeleri` ile doldurulur (spec §5.3).
import { Fragment } from 'react';
import { Alan, FormSayfasi, ImzaKutusu } from './form-sayfasi';
import type { KayitFormuProps } from './ek1-form';
import {
  BOS_ALAN,
  REGISTRATION_FORMS_METIN,
  SOZLESME_GIRIS,
  SOZLESME_KAPANIS,
  SOZLESME_SURUM,
  SOZLESME_YILDIZLI_NOT,
  dipnotSatirlari,
  formatKayitTarihi,
} from '../messages';
import { imzaSahibiSec } from '../secim';
import { type SozlesmeElleAlanlar, ekMaddeler, elleAlanSatirlari, maddeSayisi, sozlesmeMaddeleri } from '../sozlesme-metin';
import type { KayitFormuCocuk } from '../api';
import { FEE_STATUS_LABEL, formatTutar, type FeeStatus } from '@shared/fees';

export interface VeliSozlesmesiProps extends KayitFormuProps {
  elleAlanlar: SozlesmeElleAlanlar;
}

export function VeliSozlesmesi({ veri, cocuk, elleAlanlar, kampusEtiketi }: VeliSozlesmesiProps) {
  const S = REGISTRATION_FORMS_METIN.sozlesme;
  const veli = imzaSahibiSec(cocuk.veliler);
  const ek = ekMaddeler(veri.sozlesmeOzelHususlar?.icerik);
  const maddeler = sozlesmeMaddeleri({
    il: veri.okul.sehir,
    egitimYili: veri.egitimYili,
    aylik: cocuk.ucret?.aylik ?? null,
    ekMaddeler: ek,
  });
  const tarih = formatKayitTarihi(veri.uretimTarihi);
  const okulAdi = kampusEtiketi ? `${veri.okul.ad} (${kampusEtiketi})` : veri.okul.ad;
  const dipnot = dipnotSatirlari(
    veri,
    SOZLESME_SURUM,
    veri.sozlesmeOzelHususlar ? [S.ozelHususlarSurum(veri.sozlesmeOzelHususlar.surum)] : [],
  );
  return (
    <FormSayfasi okul={veri.okul} kampusEtiketi={kampusEtiketi} baslik={S.baslik} dipnotSatirlari={dipnot} testId="sozlesme-form">
      <p className="text-body">{SOZLESME_GIRIS(okulAdi, `${cocuk.ad} ${cocuk.soyad}`, veli?.adSoyad ?? BOS_ALAN)}</p>
      <div className="flex flex-col gap-2">
        {maddeler.map((m, i) => (
          <Fragment key={`${i}-${m}`}>
            <p data-testid="sozlesme-madde" className="text-body">
              {m}
            </p>
            {i === 0 ? <OdemePlani cocuk={cocuk} elleAlanlar={elleAlanlar} /> : null}
          </Fragment>
        ))}
      </div>
      <p className="text-body">{SOZLESME_KAPANIS(maddeSayisi(ek.length), tarih)}</p>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <ImzaKutusu
          etiket={S.veli}
          satirlar={[
            { etiket: S.adiSoyadi, deger: veli?.adSoyad },
            ...(veli?.tckn ? [{ etiket: S.tckn, deger: veli.tckn }] : []),
            { etiket: S.imzasi },
          ]}
        />
        <ImzaKutusu etiket={S.mudur} satirlar={[{ etiket: S.adiSoyadi }, { etiket: S.imzasi }]} />
      </div>
      <p className="text-caption text-natural-text-muted">{SOZLESME_YILDIZLI_NOT}</p>
      <p className="text-caption text-natural-text-muted">{S.dipnot}</p>
    </FormSayfasi>
  );
}

function OdemePlani({ cocuk, elleAlanlar }: { cocuk: KayitFormuCocuk; elleAlanlar: SozlesmeElleAlanlar }) {
  const S = REGISTRATION_FORMS_METIN.sozlesme;
  const u = cocuk.ucret ?? null;
  const elle = elleAlanSatirlari(elleAlanlar);
  return (
    <section data-testid="sozlesme-odeme-plani" className="ml-6 flex flex-col gap-2 border-l-2 border-natural-border-subtle pl-4">
      <p className="text-caption font-semibold uppercase text-natural-text-muted">{S.odemePlani}</p>
      {!u ? (
        <p className="text-caption text-natural-text-muted">{S.planYok}</p>
      ) : (
        <>
          {u.plan ? (
            <Alan etiket={S.plan} deger={`${u.plan.ad} · ${S.donemEtiketleri[u.plan.donem]} · ${formatTutar(u.plan.tutar)}`} />
          ) : null}
          {/* G89-A (K5) — plan satırının HEMEN ALTINDA çocuğun aktif indirim/
              ek kalem tanımları (ucret.duzeltmeler). Yüzde `%${deger}` OLARAK
              (deger zaten '0'-'100' aralığında bir sayı-metni), tutar
              `formatTutar` İLE — elle indirim/yemek/servis alanlarının
              YERİNİ alır (kullanıcı kararı 2026-09-23, K5). */}
          {(u.duzeltmeler ?? []).map((d, i) => (
            <Alan
              key={`${d.tur}-${d.ad}-${i}`}
              etiket={S.duzeltme.tur[d.tur]}
              deger={`${d.ad} · ${d.hesap === 'yuzde' ? `%${d.deger}` : formatTutar(d.deger)}`}
            />
          ))}
          <table className="w-full text-caption">
            <thead>
              <tr className="text-left text-natural-text-muted">
                {/* G93-E (Görev B2) — scope="col" süpürmesi: üçü de thead
                    içinde sütun başlığı (satır başlığı DEĞİL). */}
                <th scope="col" className="py-1">{S.vade}</th>
                <th scope="col" className="py-1">{S.tutar}</th>
                <th scope="col" className="py-1">{S.durum}</th>
              </tr>
            </thead>
            <tbody>
              {u.taksitler.map((t) => (
                <tr key={`${t.vade}-${t.tutar}`} className="border-t border-natural-border-subtle">
                  <td className="py-1">{formatKayitTarihi(t.vade)}</td>
                  <td className="py-1">{formatTutar(t.tutar)}</td>
                  <td className="py-1">{FEE_STATUS_LABEL[t.durum as FeeStatus] ?? t.durum}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-natural-border font-semibold">
                <td className="py-1">{S.toplam}</td>
                <td className="py-1">{formatTutar(u.toplam)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </>
      )}
      {elle.map((s) => (
        <Alan key={s.etiket} etiket={s.etiket} deger={s.deger} />
      ))}
    </section>
  );
}
