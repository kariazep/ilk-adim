// Köprü denemesi ikinci pencere betiği (klasik betik): görünürlük durumunu ana sürece bildirir.
// Kalıp: apps/web/src/features/kura-public/components/sahne.tsx (document.visibilityState + visibilitychange).
(function () {
  'use strict';

  window.kopru.bildir('sahne:ilk', { durum: document.visibilityState });

  document.addEventListener('visibilitychange', function () {
    window.kopru.bildir('sahne:degisim', { durum: document.visibilityState });
  });
})();
