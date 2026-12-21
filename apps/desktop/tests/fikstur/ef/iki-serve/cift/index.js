/* global Deno, Response */
// ef-kabuk testi: Deno.serve iki kez çağrılır.
Deno.serve(() => new Response('bir'));
Deno.serve(() => new Response('iki'));
