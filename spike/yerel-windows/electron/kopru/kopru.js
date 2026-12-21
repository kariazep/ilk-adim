// Köprü denemesi sayfa betiği (klasik betik; ESM değil).
// Ürün yardımcıları KOPYALANIR, içe aktarılmaz: deneme klasörü ürün koduna bağlanmaz.
// Ana süreçten gelen komuta göre ilkeli çalıştırır ve sonucu window.kopru.bildir ile yanıtlar.
(function () {
  'use strict';

  // Kaynak: apps/web/src/lib/print.ts › belgeAdiylaYazdir
  // Tek fark: tarayıcının yazdırma çağrısı YOK (işletim sistemi yazdırma iletişim kutusu otomatikleştirilemez).
  // Başlığı kurma ve afterprint ile geri yükleme birebir.
  let bekleyenTemizle = null;

  function belgeAdiylaYazdir(belgeAdi) {
    if (bekleyenTemizle) {
      bekleyenTemizle();
    }

    const oncekiBaslik = document.title;
    const tarih = new Intl.DateTimeFormat('tr-TR').format(new Date()); // gg.aa.yyyy
    document.title = `${belgeAdi} — ${tarih}`;

    const geriYukle = () => {
      document.title = oncekiBaslik;
      bekleyenTemizle = null;
    };
    window.addEventListener('afterprint', geriYukle, { once: true });
    bekleyenTemizle = () => {
      window.removeEventListener('afterprint', geriYukle);
      geriYukle();
    };
  }

  // Kaynak: apps/web/src/lib/indir.ts › blobIndir (birebir)
  function blobIndir(blob, dosyaAdi) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = dosyaAdi;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  // Kaynak: apps/web/src/features/settings/components/kaydedilmemis-uyari.tsx › uyar (birebir)
  // Aynı kalıp: apps/web/src/features/data-export/use-okul-paketi.ts › uyar
  const uyar = (e) => {
    e.preventDefault();
    // Eski Chromium sürümleri onay penceresi için returnValue ister.
    e.returnValue = '';
  };

  // Ana süreç aynı içeriği beklenen olarak bilir; indirilen dosya bununla karşılaştırılır.
  const CSV_ICERIK = 'ad;soyad\nAli;Veli\n';

  async function appSchemeOlc() {
    const sonuc = {
      standard: location.protocol === 'app:' && location.origin === 'app://ilkadim',
      localStorage: false,
      fetch: false,
    };

    try {
      // Önceki koşudan kalan değer ölçümü sahte geçirmesin: önce sil, sonra yaz, sonra oku.
      localStorage.removeItem('deneme');
      localStorage.setItem('deneme', '1');
      sonuc.localStorage = localStorage.getItem('deneme') === '1';
    } catch (hata) {
      sonuc.hata = 'localStorage: ' + String(hata && hata.message ? hata.message : hata);
    }

    try {
      const yanit = await fetch('app://ilkadim/veri.json');
      const govde = await yanit.json();
      sonuc.fetch = yanit.ok === true && govde !== null && govde.tamam === true;
    } catch (hata) {
      sonuc.hata = 'fetch: ' + String(hata && hata.message ? hata.message : hata);
    }

    return sonuc;
  }

  function disGezintiDene() {
    return new Promise(function (coz) {
      location.href = 'https://example.com/dis-gezinti';
      // Gezinti engellendiyse sayfa yerinde kalır ve bir saniye sonra hâlâ app: şemasındadır.
      setTimeout(function () {
        coz({ protokol: location.protocol });
      }, 1000);
    });
  }

  const komutlar = {
    appScheme: appSchemeOlc,
    title: function () {
      belgeAdiylaYazdir('Deneme Belgesi');
      return { baslik: document.title };
    },
    titleGeriYukle: function () {
      // Yazdırma çağrılmadığı için afterprint kendiliğinden gelmez; ürünün geri yükleme yolu elle tetiklenir.
      window.dispatchEvent(new Event('afterprint'));
      return { baslik: document.title };
    },
    willDownload: function () {
      blobIndir(new Blob([CSV_ICERIK], { type: 'text/csv' }), 'deneme.csv');
      return { tetiklendi: true };
    },
    externalLink: function () {
      const donus = window.open('https://example.com/dis-kopru');
      return { donus: donus === null ? null : typeof donus };
    },
    externalNavigate: disGezintiDene,
    willPreventUnload: function () {
      window.addEventListener('beforeunload', uyar);
      return { kuruldu: true };
    },
  };

  window.kopru.komutta(function (ad) {
    const islem = Object.prototype.hasOwnProperty.call(komutlar, ad) ? komutlar[ad] : null;
    if (islem === null) {
      window.kopru.bildir(ad, { hata: 'bilinmeyen komut' });
      return;
    }
    Promise.resolve()
      .then(function () {
        return islem();
      })
      .then(function (sonuc) {
        window.kopru.bildir(ad, sonuc);
      })
      .catch(function (hata) {
        window.kopru.bildir(ad, { hata: String(hata && hata.message ? hata.message : hata) });
      });
  });

  // Komut dinleyicisi kurulduktan SONRA hazır bildirilir; ana süreç ilk komutu bundan sonra gönderir.
  window.kopru.bildir('hazir', { protokol: location.protocol });
})();
