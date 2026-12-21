// Tema tercihini ilk boyamadan ÖNCE uygula — aksi halde koyu tema
// kullanıcısında bir kare beyaz parlama olur (FOUC).
//
// SATIR-İÇİ DEĞİL: masaüstünün içerik güvenlik kuralı
// (apps/desktop/src/ana/kurallar/icerik-guvenligi.ts) `script-src 'self'` —
// 'unsafe-inline' YOK (XSS sertleştirmesi). Satır-içi bir <script> bloğu
// uygulama penceresinde CSP tarafından SESSİZCE ENGELLENİR (yalnız devtools
// konsolunda hata). Bu yüzden ayrı bir dosya olarak public/'e konur; Vite
// publicDir davranışıyla dist/theme-init.js'e OLDUĞU GİBİ kopyalanır ve
// `script-src 'self'` kapsamında (aynı köken) sorunsuz çalışır. index.html bu dosyayı
// `<script src="/theme-init.js"></script>` ile referanslar.
//
// src/lib/theme.ts'teki TEMA_ANAHTARI ('anaokulu_tema') ile AYNI anahtar —
// modül henüz yüklenmediğinden burada sabit metin olarak tekrarlanır.
try {
  var t = localStorage.getItem('anaokulu_tema');
  var koyu = t === 'koyu' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches);
  if (koyu) {
    document.documentElement.classList.add('dark');
  }
  // G17 T41 — mobil tarayıcı çubuğu rengi (theme-color meta) ilk boyamada da
  // temayla eşleşsin. Sabit hex'ler --color-sidebar token'ının açık/koyu
  // değerleridir (app.css) — bu dosya CSS'ten ÖNCE çalıştığından token
  // okunamaz, sabit tekrarlanır (TEMA_ANAHTARI sabitiyle aynı gerekçe).
  // Canlı tema değişiminde src/lib/theme.ts uygulaTema aynı meta'yı token'dan
  // okuyarak günceller.
  var m = document.querySelector('meta[name="theme-color"]');
  if (m) {
    m.setAttribute('content', koyu ? '#020617' : '#0F8743');
  }
} catch {
  // localStorage/matchMedia erişilemezse (gizli sekme kısıtı, eski tarayıcı)
  // sessizce açık temada kalınır — theme.ts'teki fail-safe ile aynı desen.
}
