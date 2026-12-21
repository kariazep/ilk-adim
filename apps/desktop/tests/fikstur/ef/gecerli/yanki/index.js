/* global Deno, Response */
// ef-kabuk testi: yükleme anında ve istek anında okunan ortamı, isteğin yöntemini ve gövdesini geri verir.
// `kimlik` her yüklemede yenidir: ikinci kurulumun modülü yeniden değerlendirdiği buradan ölçülür.
const kimlik = Math.random();
const yuklemedekiAdres = Deno.env.get('SUPABASE_URL');

Deno.serve(async (istek) =>
  Response.json({
    kimlik,
    yuklemedekiAdres,
    adres: Deno.env.get('SUPABASE_URL'),
    olmayan: typeof Deno.env.get('OLMAYAN_AD'),
    yontem: istek.method,
    govde: await istek.text(),
    yetki: istek.headers.get('authorization'),
  }),
);
