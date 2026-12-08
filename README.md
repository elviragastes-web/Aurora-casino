# Aurora Casino — demo de juegos

Sitio web responsive con 10 minijuegos y créditos virtuales. No procesa apuestas con dinero real, pagos ni retiros.

## Ejecutar localmente
Necesitas Node.js 18 o superior.

```bash
npm install
npm run dev
```

## Publicar en GitHub Pages
1. Sube este proyecto a un repositorio de GitHub.
2. En Settings → Pages → Build and deployment, selecciona **GitHub Actions** como fuente.
3. El workflow incluido compila y publica automáticamente cada push a `main`.

## Supabase (opcional)
El frontend funciona sin Supabase: el saldo demo vive en memoria y vuelve a 10,000 al recargar.
Para preparar tablas de perfiles e historial:
1. Abre tu proyecto en Supabase.
2. En SQL Editor, ejecuta `supabase/schema.sql`.
3. Copia `.env.example` a `.env` y completa la URL y la clave pública (anon/publishable).
4. No pongas nunca la `service_role` key en el navegador.

**Importante:** las tablas SQL son una base opcional, pero esta demo no conecta todavía autenticación ni sincronización de saldo. Para un producto real, la lógica de resultados, saldo y validación debe ejecutarse en un servidor confiable; no confíes en resultados calculados por el navegador.

## Juegos incluidos
Slots, ruleta, blackjack, poker simplificado, baccarat simplificado, dados, Mines, Plinko, cara o cruz y Keno.

## Aviso
Proyecto recreativo de demostración con créditos ficticios sin valor monetario. No incluye dinero real, depósitos, retiros ni premios canjeables.
