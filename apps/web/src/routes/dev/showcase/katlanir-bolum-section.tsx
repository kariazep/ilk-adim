// apps/web/src/routes/dev/showcase/katlanir-bolum-section.tsx
// G55 Dalga 3 (spec §5.4) — KatlanirBolum vitrini: varsayılan kapalı,
// acikBaslangic, ozet ve baslikSeviyesi="h3" (mevcut ExampleCard/ControlGroup
// kalıbı, uyari-kutusu-section.tsx BİREBİR).
import { KatlanirBolum } from '../../../components/ui/katlanir-bolum';

function ExampleCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
      <p className="text-caption font-semibold text-natural-text-muted">{title}</p>
      {children}
    </div>
  );
}

function ControlGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">{title}</h3>
      <div className="mt-3">{children}</div>
    </div>
  );
}

function DortOrnek() {
  return (
    <ControlGroup title="Dört örnek">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ExampleCard title="Varsayılan kapalı">
          <KatlanirBolum id="showcase-katlanir-1" baslik="Saklama ve İmha" aciklama="Politika + bilgi amaçlı sayaçlar.">
            <p className="text-body text-natural-text-secondary">Yalnız açıldığında görünen içerik.</p>
          </KatlanirBolum>
        </ExampleCard>
        <ExampleCard title="acikBaslangic ile açık başlar">
          <KatlanirBolum id="showcase-katlanir-2" baslik="Veli Talepleri" acikBaslangic>
            <p className="text-body text-natural-text-secondary">İlk render'dan itibaren açık.</p>
          </KatlanirBolum>
        </ExampleCard>
        <ExampleCard title="ozet ile (kapalıyken başlığın sağında)">
          <KatlanirBolum id="showcase-katlanir-3" baslik="Yeniden Onay Bekleyenler" ozet="2 bekliyor">
            <p className="text-body text-natural-text-secondary">Açılınca yeniden onay tablosu burada olurdu.</p>
          </KatlanirBolum>
        </ExampleCard>
        <ExampleCard title='baslikSeviyesi="h3"'>
          <KatlanirBolum id="showcase-katlanir-4" baslik="Resmî Yazı Şablonu" baslikSeviyesi="h3">
            <p className="text-body text-natural-text-secondary">Başlık h3 olarak render edilir (varsayılan h2 yerine).</p>
          </KatlanirBolum>
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

export default function KatlanirBolumSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        KatlanirBolum — nadir bölümleri varsayılan katlı gösteren kart (spec §5.4). Katlama durumu
        HATIRLANMAZ (localStorage yok); kabuk hash döngüsü katlı hedefi DOM üzerinden açar.
      </p>
      <div className="mt-6">
        <DortOrnek />
      </div>
    </div>
  );
}
