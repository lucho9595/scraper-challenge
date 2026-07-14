# Scraper Challenge

Scraper en TypeScript para extraer metadata de documentos y descargar PDFs desde portales publicos.

El proyecto no usa Puppeteer, Playwright, Selenium ni automatizacion de navegador. Todo el flujo se resuelve con requests HTTP, manejo de cookies/sesion, parsing HTML con Cheerio y postbacks JSF/PrimeFaces.

## Targets y estado

- `oefa`: target alternativo sin VPN. Probado con formulario JSF, paginacion PrimeFaces, extraccion de metadata y descarga de PDFs.
- `pj`: target principal del desafio. Requiere salida a internet desde Peru o un proxy/VPN peruano. El proyecto incluye la estructura del target, validacion de red peruana y helpers JSF para completarlo/probarlo cuando haya acceso.

Por defecto el scraper usa `SCRAPER_TARGET=oefa`, porque permite validar el flujo completo sin VPN.

## Requisitos

- Node.js 20+
- npm
- Para `SCRAPER_TARGET=pj`: VPN/proxy con salida desde Peru, salvo que se use `REQUIRE_PERU_IP=false` para pruebas.

## Instalacion

```bash
npm install
```

## Ejecucion

### Ejecucion rapida sin VPN

```bash
SCRAPER_TARGET=oefa npm run scrape
```

En PowerShell:

```powershell
$env:SCRAPER_TARGET="oefa"
npm run scrape
```

Por defecto se procesan `MAX_PAGES=2`. En OEFA eso equivale a 20 documentos, porque el sitio devuelve 10 resultados por pagina. El scraper descarga los PDFs y guarda los resultados en `data/oefa`.

Para hacer una prueba rapida sin descargar PDFs:

```powershell
$env:DOWNLOAD_PDFS="false"
npm run scrape
Remove-Item Env:\DOWNLOAD_PDFS
```

### Ejecutar mas paginas

`MAX_PAGES` controla cuantas paginas de resultados procesa el scraper.

Ejemplo: procesar 5 paginas de OEFA, aproximadamente 50 documentos:

```powershell
$env:SCRAPER_TARGET="oefa"
$env:MAX_PAGES="5"
npm run scrape
```

### Ejecutar todas las paginas de OEFA

En una corrida de prueba, OEFA informo `Pagina 1 de 176`, es decir, unas 176 paginas y 1753 registros. Para dejar el scraper corriendo hasta el final:

```powershell
$env:SCRAPER_TARGET="oefa"
$env:MAX_PAGES="176"
$env:REQUEST_DELAY_MS="2000"
npm run scrape
```

Notas:

- No es necesario descargar todos los documentos para demostrar el desafio. El enunciado pide demostrar que el scraper puede hacerlo si se deja corriendo.
- Una corrida completa puede tardar bastante porque descarga muchos PDFs.
- El delay ayuda a no sobrecargar el servidor y reduce la posibilidad de rate limiting.

### Sitio principal con VPN peruana

Conectate primero a una VPN que tenga salida desde Peru y luego ejecuta:

```bash
SCRAPER_TARGET=pj REQUIRE_PERU_IP=true npm run scrape
```

En PowerShell:

```powershell
$env:SCRAPER_TARGET="pj"
$env:REQUIRE_PERU_IP="true"
npm run scrape
```

### Sitio principal con proxy peruano

```bash
SCRAPER_TARGET=pj HTTPS_PROXY=http://usuario:password@host:puerto npm run scrape
```

El scraper detecta la IP publica al iniciar y valida que sea peruana cuando `REQUIRE_PERU_IP=true`.

## Variables de entorno

| Variable | Default | Descripcion |
| --- | --- | --- |
| `SCRAPER_TARGET` | `oefa` | `oefa` o `pj`. |
| `OUTPUT_DIR` | `data` | Carpeta donde se guardan JSON y PDFs. |
| `MAX_PAGES` | `2` | Cantidad maxima de paginas a procesar. En OEFA cada pagina tiene 10 resultados. |
| `DOWNLOAD_PDFS` | `true` | Descarga PDFs cuando hay URL disponible. |
| `REQUEST_DELAY_MS` | `1000` | Delay entre requests para no sobrecargar el sitio. |
| `REQUIRE_PERU_IP` | `true` para `pj` | Frena si el target principal no detecta salida desde Peru. |
| `HTTP_PROXY` / `HTTPS_PROXY` | vacio | Proxy HTTP/SOCKS compatible con Node/axios. |

## Salidas

El scraper escribe:

- `data/<target>/documents.json`: documentos extraidos.
- `data/<target>/failed-downloads.json`: PDFs que no pudieron descargarse.
- `data/<target>/pdfs/`: PDFs descargados.

Ejemplo para OEFA:

```txt
data/oefa/documents.json
data/oefa/failed-downloads.json
data/oefa/pdfs/
```

`data/` esta incluido en `.gitignore`, por lo que los resultados descargados no se suben al repositorio.

## Manejo de 429

Las descargas de PDFs usan reintentos con backoff exponencial. Si una descarga sigue fallando despues del limite configurado, se registra en `failed-downloads.json` y el scraper continua con el siguiente documento.

Ademas, antes de guardar un archivo con extension `.pdf`, el scraper valida que la respuesta empiece con la firma `%PDF-`. Esto evita guardar paginas HTML de error como si fueran PDFs validos.

## Scripts

```bash
npm test
npm run build
npm run scrape
```

## Nota tecnica

El target `oefa` resuelve un flujo JSF real sin navegador: obtiene `javax.faces.ViewState`, envia el formulario de busqueda, pagina con Ajax PrimeFaces y descarga PDFs mediante postback.

El target `pj` esta separado del core y preparado para flujos JSF, incluyendo deteccion de `javax.faces.ViewState`. Si el sitio cambia nombres de formularios o eventos de paginacion, el ajuste queda localizado en `src/targets/pj.ts`.

## Comandos utiles

Verificar tests:

```bash
npm test
```

Verificar TypeScript:

```bash
npm run build
```

Limpiar resultados locales:

```powershell
Remove-Item .\data -Recurse -Force
```
