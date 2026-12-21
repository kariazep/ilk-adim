import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { Relation } from '@shared/children';
import { formatPhoneTR } from '@shared/children-sabitler';
import { maskeleTelefon, maskeleEposta } from '@shared/mask';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from '../../../components/ui/sheet';
import { ROZET_BICIM } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { EmptyState } from '../../../components/ui/empty-state';
import { MaskeliDeger } from '../../../components/ui/maskeli-deger';
import { Skeleton } from '../../../components/ui/skeleton';
import { toast } from '../../../components/ui/toast';
import { cn } from '../../../lib/cn';
import { logPiiView } from '../../privacy/reveal-api';
import { MASKELEME_METIN } from '../../privacy/reveal-messages';
import type { GuardianRow } from '../api';
import { GUARDIANS_METIN } from '../messages';

// features/guardians/components/veli-detay-sheet.tsx — G68-C1 Görev 2
// (Sonnet-B). /guardians ekranının "Veliler" sekmesinde bir satıra
// tıklanınca sağdan açılan detay paneli — iletişim bilgileri, bağlı
// çocuklar (ilişki + yalnız TRUE bayrak accent pill'leri + bağı kaldır),
// evraklar bölümü (çocuk kartına yönlendirme) ve alt eylemler (düzenle /
// KVKK sil).
//
// Bağı kaldır + KVKK sil ONAY DIYALOGLARI bu bileşenin İÇİNDE tutulur —
// üst hook (`use-veliler.ts`) hangi çocuğun hedeflendiğini BİLMEZ, yalnız
// `onBagiKaldir(childId)`/`onKvkkSil()` callback'lerini alır. Mutasyon
// bitince (başarı ya da hata, `bagiKaldiriliyor`/`kvkkSiliniyor` false'a
// döner) onay diyaloğu OTOMATİK kapanır — kullanıcı ikinci bir "kapat"
// tıklamasına gerek duymaz (aşağıdaki `oncekiYukleniyorRef` deseni).
export interface VeliDetaySheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  veli: GuardianRow | null;
  yukleniyor: boolean;
  hata: boolean;
  onTekrarDene: () => void;
  onDuzenle: () => void;
  onKvkkSil: () => void;
  kvkkSiliniyor: boolean;
  onCocukBagla: () => void;
  onBagiKaldir: (childId: string) => void;
  bagiKaldiriliyor: boolean;
  // G80 K8 — telefon/e-posta hücrelerinin `log_pii_view` çağrısı için
  // (routes/children/index.tsx kalıbı AYNEN).
  orgId: string;
}

// children/components/kisiler-bolumu.tsx:YakinlikRozet İLE AYNI şekil
// (§9.4 kategori-kimlik ilkesi — bu ilişki/bayrak etiketleri bir DURUM
// DEĞİL, kimlik bilgisi taşır; Badge'in 5 semantic tone'undan biri
// ALINMAZ). `ROZET_BICIM` badge.tsx'ten (ikisi de aynı çekirdek şekli
// paylaşıyor) — yalnız renk burada accent ailesinden.
function IliskiRozet({ children }: { children: ReactNode }) {
  return <span className={cn(ROZET_BICIM, 'bg-accent-pink-bg text-accent-pink')}>{children}</span>;
}

function BayrakRozet({ children }: { children: ReactNode }) {
  return <span className={cn(ROZET_BICIM, 'bg-accent-blue-bg text-accent-blue')}>{children}</span>;
}

export function VeliDetaySheet({
  open,
  onOpenChange,
  veli,
  yukleniyor,
  hata,
  onTekrarDene,
  onDuzenle,
  onKvkkSil,
  kvkkSiliniyor,
  onCocukBagla,
  onBagiKaldir,
  bagiKaldiriliyor,
  orgId,
}: VeliDetaySheetProps) {
  const { detay } = GUARDIANS_METIN;

  // Bağı kaldırılacak çocuğun id'si — açık ConfirmDialog'un HEDEFİ. Her
  // çocuk satırının kendi "Bağı kaldır" düğmesi bunu ayarlar.
  const [bagiKaldirHedef, setBagiKaldirHedef] = useState<string | null>(null);
  const [kvkkSilAcik, setKvkkSilAcik] = useState(false);

  // Mutasyon dış proptan geliyor (bu bileşen `useMutation`ı KENDİSİ
  // çağırmaz) — "önceki loading true, şimdi false" geçişini yakalayıp ilgili
  // onay diyaloğunu kapatır (başarı VEYA hata fark etmeksizin: hata zaten
  // toast'la bildirilir, diyaloğun açık kalması kullanıcıyı ikinci bir
  // "vazgeç" tıklamasına zorlardı).
  const oncekiBagiKaldiriliyorRef = useRef(bagiKaldiriliyor);
  useEffect(() => {
    if (oncekiBagiKaldiriliyorRef.current && !bagiKaldiriliyor) {
      setBagiKaldirHedef(null);
    }
    oncekiBagiKaldiriliyorRef.current = bagiKaldiriliyor;
  }, [bagiKaldiriliyor]);

  const oncekiKvkkSiliniyorRef = useRef(kvkkSiliniyor);
  useEffect(() => {
    if (oncekiKvkkSiliniyorRef.current && !kvkkSiliniyor) {
      setKvkkSilAcik(false);
    }
    oncekiKvkkSiliniyorRef.current = kvkkSiliniyor;
  }, [kvkkSiliniyor]);

  const hedefCocuk = veli?.cocuklar.find((c) => c.childId === bagiKaldirHedef) ?? null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg" data-testid="veli-detay-sheet">
        {yukleniyor ? (
          <div className="flex flex-col gap-3" data-testid="veli-detay-iskelet">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : hata ? (
          <EmptyState
            title={GUARDIANS_METIN.hataDurumu.baslik}
            description={GUARDIANS_METIN.hataDurumu.aciklama}
            action={<Button onClick={onTekrarDene}>{GUARDIANS_METIN.hataDurumu.tekrarDene}</Button>}
          />
        ) : veli === null ? (
          <EmptyState title={GUARDIANS_METIN.hatalar.bulunamadi} />
        ) : (
          <>
            <SheetHeader>
              <SheetTitle>{veli.fullName}</SheetTitle>
            </SheetHeader>

            <div className="mt-6 flex flex-1 flex-col gap-6 overflow-y-auto">
              <section className="flex flex-col gap-2">
                <h3 className="text-caption font-semibold text-natural-text-muted">
                  {detay.iletisim}
                </h3>
                <dl className="flex flex-col gap-1.5 text-body text-natural-text">
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-natural-text-secondary">{GUARDIANS_METIN.duzenle.alanlar.telefon.etiket}</dt>
                    <dd>
                      {/* G80 K8 — telefon varsayılan MASKELİ (routes/children/
                          index.tsx'teki birincil veli telefonu `MaskeliDeger` deseni AYNEN). */}
                      <MaskeliDeger
                        maskeli={maskeleTelefon(veli.phone)}
                        tam={formatPhoneTR(veli.phone)}
                        onGoster={() => logPiiView(orgId, 'guardian', veli.id, 'phone')}
                        onHata={() => toast.error(MASKELEME_METIN.hata)}
                        gosterEtiketi={MASKELEME_METIN.goster}
                        gizleEtiketi={MASKELEME_METIN.gizle}
                        gosterAriaLabel={MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, veli.fullName)}
                        gizleAriaLabel={MASKELEME_METIN.gizleAria(GUARDIANS_METIN.duzenle.alanlar.telefon.etiket, veli.fullName)}
                      />
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-natural-text-secondary">{GUARDIANS_METIN.duzenle.alanlar.eposta.etiket}</dt>
                    <dd>
                      {veli.email ? (
                        <MaskeliDeger
                          maskeli={maskeleEposta(veli.email)}
                          tam={veli.email}
                          onGoster={() => logPiiView(orgId, 'guardian', veli.id, 'email')}
                          onHata={() => toast.error(MASKELEME_METIN.hata)}
                          gosterEtiketi={MASKELEME_METIN.goster}
                          gizleEtiketi={MASKELEME_METIN.gizle}
                          gosterAriaLabel={MASKELEME_METIN.gosterAria(GUARDIANS_METIN.duzenle.alanlar.eposta.etiket, veli.fullName)}
                          gizleAriaLabel={MASKELEME_METIN.gizleAria(GUARDIANS_METIN.duzenle.alanlar.eposta.etiket, veli.fullName)}
                        />
                      ) : (
                        '—'
                      )}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-natural-text-secondary">{GUARDIANS_METIN.duzenle.alanlar.adres.etiket}</dt>
                    <dd className="text-right">{veli.address ?? '—'}</dd>
                  </div>
                </dl>
              </section>

              <section className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-caption font-semibold text-natural-text-muted">
                    {detay.cocuklar}
                  </h3>
                  <Button type="button" variant="secondary" size="sm" onClick={onCocukBagla}>
                    {detay.cocukBagla}
                  </Button>
                </div>

                {veli.cocuklar.length === 0 ? (
                  <p className="text-body text-natural-text-secondary">{detay.bosCocuk}</p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {veli.cocuklar.map((cocuk) => (
                      <li key={cocuk.childId} className="rounded-xl border border-natural-border-subtle p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Link
                            to={`/children/${cocuk.childId}`}
                            className="font-semibold text-natural-text underline-offset-2 hover:underline"
                          >
                            {cocuk.ad}
                          </Link>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setBagiKaldirHedef(cocuk.childId)}
                          >
                            {detay.bagiKaldir}
                          </Button>
                        </div>
                        <p className="text-caption text-natural-text-muted">{cocuk.sinifAd ?? '—'}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {/* GuardianChildLink.relation `string` (api.ts) — DB
                              RELATIONS enum'uyla sınırlı, dış sözleşme geniş
                              tutuluyor; gösterim için Relation'a çevrilir
                              (children/components/guardians-form.tsx İLE AYNI
                              cast ilkesi). */}
                          <IliskiRozet>{detay.iliski(cocuk.relation as Relation)}</IliskiRozet>
                          {cocuk.isPrimary ? <BayrakRozet>{detay.bayraklar.birincil}</BayrakRozet> : null}
                          {cocuk.isLegal ? <BayrakRozet>{detay.bayraklar.yasalTemsilci}</BayrakRozet> : null}
                          {cocuk.canPickup ? <BayrakRozet>{detay.bayraklar.teslimAlabilir}</BayrakRozet> : null}
                          {cocuk.isEmergency ? <BayrakRozet>{detay.bayraklar.acilKisi}</BayrakRozet> : null}
                          {cocuk.receivesNotifications ? <BayrakRozet>{detay.bayraklar.bildirim}</BayrakRozet> : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {veli.cocuklar.length > 0 ? (
                <section className="flex flex-col gap-2">
                  <h3 className="text-caption font-semibold text-natural-text-muted">
                    {detay.evraklar}
                  </h3>
                  <ul className="flex flex-col gap-1.5">
                    {veli.cocuklar.map((cocuk) => (
                      <li key={cocuk.childId}>
                        {/* G68-D-1 F-1 — "Çocuklar" bölümündeki linkten (üstte,
                            hedefi `/children/:id`) BİLİNÇLİ FARKLI: burası
                            doğrudan çocuk detayının "Evrak" sekmesine
                            (`?sekme=evrak`) götürür, metni de bunu söyler. */}
                        <Link
                          to={`/children/${cocuk.childId}?sekme=evrak`}
                          className="text-body text-natural-accent underline-offset-2 hover:underline"
                        >
                          {detay.evrakLink(cocuk.ad)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>

            {/* G68-D-1 F-12 — 375px'te iki eylem (Düzenle / Veli kaydını sil)
                dikey ve tam genişlik; sm ve üstünde bugünkü yatay + flex-wrap
                düzen korunur. */}
            <SheetFooter className="flex-col sm:flex-row sm:flex-wrap">
              <Button type="button" variant="secondary" className="w-full sm:w-auto" onClick={onDuzenle}>
                {detay.duzenle}
              </Button>
              <Button type="button" variant="dangerSecondary" className="w-full sm:w-auto" onClick={() => setKvkkSilAcik(true)}>
                {detay.kvkkSil}
              </Button>
            </SheetFooter>

            <ConfirmDialog
              open={bagiKaldirHedef !== null}
              onOpenChange={(o) => {
                if (!o) setBagiKaldirHedef(null);
              }}
              title={GUARDIANS_METIN.bagiKaldirOnay.baslik}
              description={GUARDIANS_METIN.bagiKaldirOnay.aciklama(hedefCocuk?.ad ?? '')}
              confirmLabel={GUARDIANS_METIN.bagiKaldirOnay.onayla}
              tone="danger"
              loading={bagiKaldiriliyor}
              onConfirm={() => {
                if (bagiKaldirHedef) onBagiKaldir(bagiKaldirHedef);
              }}
            />

            <ConfirmDialog
              open={kvkkSilAcik}
              onOpenChange={setKvkkSilAcik}
              title={GUARDIANS_METIN.kvkkSilOnay.baslik}
              description={GUARDIANS_METIN.kvkkSilOnay.aciklama}
              confirmLabel={GUARDIANS_METIN.kvkkSilOnay.onayla}
              tone="danger"
              loading={kvkkSiliniyor}
              onConfirm={onKvkkSil}
            />
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
