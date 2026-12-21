import { Paperclip } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { SaglikKilitliDurum } from '../../masaustu/disk-sifreleme-bildirimi';
import { useSaglikKilidi } from '../../masaustu/saglik-kilidi';
import { SAGLIK_RIZASI_TURLERI } from '../../settings/components/evrak-katalog-listesi';
import type { DocumentMatrixRow, DocumentBelgeHucresi } from '../api';
import { DOCUMENTS_METIN } from '../messages';
import { useDosyaGoruntule } from '../use-dosya-goruntule';
import { BelgeKarti } from './belge-karti';
import { EvrakYuklemeWidget } from './evrak-yukleme-widget';

// features/documents/components/evrak-satir-detay.tsx — G45 Faz 2 Görev 7
// (spec §7 Adım 5). Genişletilmiş satırın gövdesi — Görev 5/6 döneminin
// "yalnız yükleme paneli" görünümü YERİNE, belge başına bir kart: kısa etiket
// (accent pill — kategori/kimlik etiketidir, semantic tone ALMAZ), durum
// rozeti (Badge, matris hücresiyle AYNI beş-tonluk eşleme), son tarih/teslim
// tarihi, duzeltme_istendi ise gerekçe notu (UyariKutusu tone="warning"), ve
// dosya eylemi (dosyaIzinli ise mevcut EvrakYuklemeWidget + Görüntüle;
// dosyaIzinli=false ise widget YERİNE tek satırlık açıklama). `gerekli=false`
// belge burada HİÇ görünmez — satır detayı, matrisin aksine, kolon hizasına
// BAĞLI DEĞİL (o kısıtlama yalnız EvrakHucre'ye/tabloya özgüdür).
export interface EvrakSatirDetayProps {
  row: DocumentMatrixRow;
  orgId: string;
  isim: string;
}

export function EvrakSatirDetay({ row, orgId, isim }: EvrakSatirDetayProps) {
  const gerekliBelgeler = row.belgeler.filter((b) => b.gerekli);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-1.5">
        <Paperclip size={12} className="text-natural-accent" aria-hidden />
        <p className="text-caption font-semibold text-natural-text-secondary">
          {DOCUMENTS_METIN.tablo.yuklemePaneliBasligi(isim)}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {gerekliBelgeler.map((belge) => (
          <EvrakBelgeKarti key={belge.docType} orgId={orgId} childId={row.childId} belge={belge} />
        ))}
      </div>
    </div>
  );
}

interface EvrakBelgeKartiProps {
  orgId: string;
  childId: string;
  belge: DocumentBelgeHucresi;
}

// Y7-1 kartı G14 — sağlık taramalarında (`SAGLIK_RIZASI_TURLERI`) disk şifrelemesi kapalıyken yükleme ve
// "Görüntüle" çizilmez, yerine `SaglikKilitliDurum` çizilir; kilit yanıtı gelene dek ikisi de çizilmez.
function EvrakBelgeKarti({ orgId, childId, belge }: EvrakBelgeKartiProps) {
  const { goruntuleniyor, goruntule } = useDosyaGoruntule(orgId, childId, belge.docType);
  const { yukleniyor, kilitli } = useSaglikKilidi();
  const saglikTuru = SAGLIK_RIZASI_TURLERI.includes(belge.docType);

  return (
    // G45 Faz 3 Görev 4 (E26) — gövde artık ortak BelgeKarti'de (Adım 1
    // diff'i TEK kaynak); bu sarmalayıcı (rounded-xl, gölgesiz) cocuk-evrak-
    // karti.tsx'in Card sarmalayıcısından (rounded-2xl + shadow-card) BİLE
    // İSTE farklı bırakıldı — DOM/görsel çıktı BİREBİR korunuyor (belge-
    // karti.tsx başlık yorumu).
    <div className="flex flex-col gap-2 rounded-xl border border-natural-border-subtle bg-natural-surface-raised p-3">
      <BelgeKarti
        etiket={belge.etiket}
        kisaEtiket={belge.kisaEtiket}
        durum={belge.durum}
        geciken={belge.geciken}
        sonTarih={belge.sonTarih}
        teslimTarihi={belge.teslimTarihi}
        notMetni={belge.notMetni}
        aksiyon={
          belge.dosyaIzinli && saglikTuru && (kilitli || yukleniyor) ? (
            kilitli ? <SaglikKilitliDurum /> : null
          ) : belge.dosyaIzinli ? (
            <div className="flex flex-col gap-2">
              <EvrakYuklemeWidget orgId={orgId} childId={childId} belge={belge} />
              {belge.dosyaVar ? (
                <Button
                  type="button"
                  variant="ghost"
                  // CLAUDE.md — dokunma hedefleri ≥44px (spec §7); vasi-belge-
                  // widget.tsx'in AYNI-görevli düğmesi `size="sm"` (32px) kullanır
                  // ama o ÖNCEKİ bir işin kodu (kapsam dışı) — bu YENİ görevde
                  // bilinçli olarak `md` (44px) seçildi.
                  size="md"
                  loading={goruntuleniyor}
                  onClick={() => void goruntule()}
                >
                  {DOCUMENTS_METIN.yukleme.goruntule}
                </Button>
              ) : null}
            </div>
          ) : (
            <p className="text-caption text-natural-text-muted">{DOCUMENTS_METIN.yukleme.dosyaIzinliDegil}</p>
          )
        }
      />
    </div>
  );
}
