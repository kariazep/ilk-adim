/* global Deno */
// ef-kabuk testi: işleyici Response yerine düz nesne döndürür.
Deno.serve(async () => ({ status: 200 }));
