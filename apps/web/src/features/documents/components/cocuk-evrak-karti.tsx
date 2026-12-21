import { useQuery } from '@tanstack/react-query';
import { kayitFormuSluguMu } from '@shared/documents';
import { Button } from '../../../components/ui/button';
import { Card } from '../../../components/ui/card';
import { EmptyState } from '../../../components/ui/empty-state';
import { IlerlemeCubugu } from '../../../components/ui/ilerleme-cubugu';
import { MuhurRozet } from '../../../components/ui/muhur-rozet';
import { Skeleton } from '../../../components/ui/skeleton';
import { SaglikKilitliDurum } from '../../masaustu/disk-sifreleme-bildirimi';
import { useSaglikKilidi } from '../../masaustu/saglik-kilidi';
import { SAGLIK_RIZASI_TURLERI } from '../../settings/components/evrak-katalog-listesi';
import { documentKeys, fetchDocumentCompliance, type DocumentBelgeHucresi } from '../api';
import { DOCUMENTS_METIN } from '../messages';
import { useDosyaGoruntule } from '../use-dosya-goruntule';
import { BelgeKarti } from './belge-karti';
import { UretilenBelgeler } from './uretilen-belgeler';

// features/documents/components/cocuk-evrak-karti.tsx — G45 Faz 2 Görev 10
// (spec §6.2). Çocuk detayının "Evraklar" sekmesi. Tek çocuk için AYRI bir
// RPC yazılmadı: get_document_compliance (Görev 4) zaten org roster'ını
// döndürüyor, bu bileşen onu documentKeys.compliance(orgId) anahtarıyla
// çeker.
// ⚠ DÜZELTME (kontrolör incelemesi turu 1, Important #1) — ÖNCEKİ bir yorum
// burada "/documents ekranıyla AYNI sorgu anahtarını paylaşıyor, ikinci bir
// ağ gidiş-dönüşü olmaz" diyordu; bu YANLIŞTI. /documents ekranı
// (routes/documents/index.tsx DocumentsPage'in useQuery'si) documentKeys.MATRIX'i kullanır —
// compliance'a EK olarak veli iletişim bilgisini birleştiren AYRI bir
// sorgu anahtarı (documentKeys.compliance ile documentKeys.matrix
// TanStack için yapısal olarak FARKLI diziler, biri diğerinin öneki
// DEĞİL — features/documents/api.ts documentKeys). Yani /documents'tan bu sayfaya geçen bir
// kullanıcı GERÇEKTEN ikinci bir ağ isteği tetikler; paylaşılan önbellek
// YOKTUR o iki ekran arasında. Gerçek paylaşım BAŞKA bir yerde: BU SAYFANIN
// (children/detail.tsx) İÇİNDE, Genel sekmesinin eksik-belge rozeti VE bu
// bileşen AYNI documentKeys.compliance(orgId) anahtarını okur — o paylaşım
// GERÇEK ve testli (children-detail.test.tsx, "İKİNCİ bir çağrı YAPILMAZ").
// P3'ün (evrak-matrisi.tsx'teki onSettled) documentKeys.all(orgId) ÖNEKİNİ
// invalidate etmesi yine de ÖNEMLİ — bu önek hem matrix'in hem compliance'ın
// öneki olduğundan, /documents'ta yapılan bir değişiklik bu sayfanın
// (önceden ziyaret edilip önbellekte kalmış) compliance verisini BAYAT
// bırakmaz; sonraki gözlemde (mount/tab geçişi) yeniden çekilir. 500+
// çocuklu bir org'da org-geneli roster'ı TEK çocuk için çekme tercihi yine
// de yeniden ölçülmelidir — Faz 2 devir listesine yazıldı.
//
// Kural 1 (kontrolör) — YAZMA YÜZEYİ YOK: durum değiştirme/onaylama/
// düzeltme-isteme yalnız /documents ekranında kalır (evrak-matrisi.tsx +
// evrak-hucre-menu.tsx). Bu sekme salt-okunurdur; iki yerde iki farklı
// yazma yolu tutmak Faz 1'in KK6 dersine (sözleşme değişince eski mock'la
// donan test) aykırı düşerdi. Kural 2 — `gerekli === false` belgeler HİÇ
// listelenmez (matriste kolon hizası için nötr hücre çizilirdi; burada
// tablo yok, atlamak doğru — evrak-satir-detay.tsx'teki AYNI filtre).
export interface CocukEvrakKartiProps {
  orgId: string;
  childId: string;
  // G46 Dalga D — üç kayıt formu (KAYIT_FORMU_SLUGLARI) için DOCUMENTS_METIN.kayitFormu.formuHazirla
  // eylemi; modal ROTADA mount edilir (bu bileşen kayıt formu modülünü İTHAL
  // ETMEZ — P3), yalnız bu callback'i çağırır.
  onFormuHazirla?: (docType: string) => void;
}

export function CocukEvrakKarti({ orgId, childId, onFormuHazirla }: CocukEvrakKartiProps) {
  const C = DOCUMENTS_METIN.cocuk;

  const query = useQuery({
    queryKey: documentKeys.compliance(orgId),
    queryFn: () => fetchDocumentCompliance(orgId),
    enabled: Boolean(orgId),
  });

  // Hook'lar koşulsuz — erken dönüşlerden ÖNCE (rules-of-hooks). Satır
  // bulunamazsa (roster henüz gelmedi/hata/çocuk bu org'da yok) `null`.
  const satir = query.data?.satirlar.find((s) => s.childId === childId) ?? null;

  // Dört durum (§10.3): yükleniyor → hata → boş (satır yok) → içerik —
  // routes/documents/index.tsx'teki AYNI sıra.
  if (query.isPending) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-2 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <EmptyState
        title={DOCUMENTS_METIN.hata.baslik}
        description={DOCUMENTS_METIN.hata.aciklama}
        action={<Button onClick={() => void query.refetch()}>{DOCUMENTS_METIN.hata.tekrarDene}</Button>}
      />
    );
  }

  if (!satir) {
    return <EmptyState title={C.bos.baslik} description={C.bos.aciklama} />;
  }

  const gerekliBelgeler = satir.belgeler.filter((b) => b.gerekli);
  const eksiksiz = satir.eksikSayisi === 0;
  const ilerlemeTonu = eksiksiz ? 'success' : satir.gecikenSayisi > 0 ? 'danger' : 'warning';

  return (
    <div className="flex flex-col gap-4">
      {eksiksiz ? (
        <MuhurRozet tone="success" className="w-fit animate-muhur-bas">
          {C.muhurMetni}
        </MuhurRozet>
      ) : null}

      <Card className="flex flex-col gap-2 p-5">
        <IlerlemeCubugu
          deger={satir.tamamSayisi}
          enBuyuk={satir.gerekliSayisi}
          tone={ilerlemeTonu}
          etiket={C.ilerlemeAriaEtiket}
        />
        <p className="text-caption text-natural-text-muted">{C.ilerlemeMetni(satir.tamamSayisi, satir.gerekliSayisi)}</p>
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {gerekliBelgeler.map((belge) => (
          <CocukEvrakBelgeKarti
            key={belge.docType}
            orgId={orgId}
            childId={childId}
            belge={belge}
            onFormuHazirla={onFormuHazirla}
          />
        ))}
      </div>

      {/* G89-D — sunucu tarafında üretilen PDF'lerin (document-pdf EF)
          listesi; belge kartları grid'inin ALTINDA, kendi useQuery'siyle. */}
      <UretilenBelgeler orgId={orgId} childId={childId} />
    </div>
  );
}

interface CocukEvrakBelgeKartiProps {
  orgId: string;
  childId: string;
  belge: DocumentBelgeHucresi;
  onFormuHazirla?: (docType: string) => void;
}

// evrak-satir-detay.tsx:EvrakBelgeKarti İLE AYNI görsel kalıp (kısa etiket
// accent pill + durum rozeti + tarihler + düzeltme notu), yalnız YAZMA
// widget'ı (EvrakYuklemeWidget) YOK — bu kart salt-okunur. "Görüntüle"
// dosyaVar iken görünür; useDosyaGoruntule
// (Görev 7'nin paylaşılan hook'u) burada da TEK kaynak, kopyalanmadı.
function CocukEvrakBelgeKarti({ orgId, childId, belge, onFormuHazirla }: CocukEvrakBelgeKartiProps) {
  const { goruntuleniyor, goruntule } = useDosyaGoruntule(orgId, childId, belge.docType);

  // G45 Faz 3 Görev 4 (E26) — gövde artık ortak BelgeKarti'de (Adım 1 diff'i
  // TEK kaynak); Card sarmalayıcısı (rounded-2xl + shadow-card) evrak-satir-
  // detay.tsx'in ham div'inden (rounded-xl, gölgesiz) BİLE İSTE farklı
  // bırakıldı — DOM/görsel çıktı BİREBİR korunuyor (belge-karti.tsx başlık
  // yorumu).
  // Y7-1 kartı G14 — sağlık taramalarında (`SAGLIK_RIZASI_TURLERI`) disk şifrelemesi kapalıyken "Görüntüle" yerine
  // `SaglikKilitliDurum` çizilir; kilit yanıtı gelene dek "Görüntüle" çizilmez.
  const { yukleniyor, kilitli } = useSaglikKilidi();
  const saglikKapali = SAGLIK_RIZASI_TURLERI.includes(belge.docType) && (kilitli || yukleniyor);
  const gosterGoruntule = belge.dosyaVar && !saglikKapali;
  const gosterFormuHazirla = Boolean(onFormuHazirla) && kayitFormuSluguMu(belge.docType);

  return (
    <Card className="flex flex-col gap-2 p-3">
      <BelgeKarti
        etiket={belge.etiket}
        kisaEtiket={belge.kisaEtiket}
        durum={belge.durum}
        geciken={belge.geciken}
        sonTarih={belge.sonTarih}
        teslimTarihi={belge.teslimTarihi}
        notMetni={belge.notMetni}
        aksiyon={
          saglikKapali && kilitli ? (
            <SaglikKilitliDurum />
          ) : gosterGoruntule || gosterFormuHazirla ? (
            <div className="flex flex-col gap-2">
              {gosterGoruntule ? (
                <Button type="button" variant="ghost" size="md" loading={goruntuleniyor} onClick={() => void goruntule()}>
                  {DOCUMENTS_METIN.yukleme.goruntule}
                </Button>
              ) : null}
              {gosterFormuHazirla ? (
                <Button type="button" variant="secondary" size="md" onClick={() => onFormuHazirla?.(belge.docType)}>
                  {DOCUMENTS_METIN.kayitFormu.formuHazirla}
                </Button>
              ) : null}
            </div>
          ) : null
        }
      />
    </Card>
  );
}
