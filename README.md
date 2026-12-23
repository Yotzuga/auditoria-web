# Auditoría (versión web)

App web para llevar el tablero del buscaminas inverso (reemplaza la hoja de Google "Mine").
Implementa las pantallas web de `Mineswepper.pen`: tablero, panel de casilla, recompensas,
**Nuevo mapa** y **Mis mapas**.

React 19 · Vite · Tailwind CSS 4 · lucide-react · Inter + JetBrains Mono.

## Usar

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # genera dist/
```

## Datos: `mapas.json`

La primera vez, pulsa **Vincular mapas.json** (arriba) y elige **Crear** o **Abrir**. Desde entonces la app
guarda **solo cuando tú lo pides**: botón **Guardar** o `Ctrl S` (Chrome o Edge; si el navegador pide permiso
otra vez, la pastilla dice **Reconectar**). Recomendado: `data/mapas.json` dentro del proyecto.
Cada guardado escribe a la vez en el archivo vinculado, en `localStorage` (respaldo del navegador) y en la nube si
hay sesión. No hay autoguardado: si cierras o recargas con cambios sin guardar, el navegador pregunta antes.
Si el archivo no se puede leer, la app no lo toca.

```json
{
  "version": 1,
  "actual": "2",
  "mapas": {
    "2": {
      "nombre": "Mapa 2", "cols": 6, "filas": 3, "minas": 7,
      "creado": "2026-10-17T14:00:00-05:00", "editado": "2026-10-17T14:32:00-05:00",
      "tablero": [
        "0 1 k2 w x .",
        "q 0 1 Xg x e",
        "r . . . . ."
      ]
    }
  }
}
```

Códigos de casilla (separados por espacio, una cadena por fila). Ojo: la letra que se guarda **no** es la tecla
que se pulsa (ver la tabla de Notación).

| Código | Botón | Se ve | Tecla |
|---|---|---|---|
| `.` | sin definir | vacía | `⌫` / `Supr` |
| `0` | Cero | `–` gris | `0` |
| `1`–`8` | número revelado | número en color | `1`–`8` |
| `k1`–`k8` | número conocido (sin revelar) | número en color, fondo oscuro | `Num 1`–`8` o `⇧1`–`⇧8` |
| `x` | Identificada | `x` | `X` |
| `X` | Revelada; con sufijo = recompensa: `Xp` Plinko, `Xm` Mines, `Xg` Gachas, `Xc` Cartas, `Xs` SP, `Xe` Esencias (`Xv`, el antiguo Variado, se lee como SP) | `X` | `⇧X` |
| `r` | Posible mina | `○` | `O` o `R` |
| `w` | Nº seguro | `#` | `Q` |
| `e` | Sin certeza | `–` rojo | `W` |
| `q` | Cero seguro (sin picar) | `–` blanco | `E` |

Marcadas, reveladas, total, recompensas y estado del mapa **no se guardan**: se calculan al abrir.
`npm test` comprueba que codificar y decodificar no pierde nada.

## Notación (teclas)

Fuente: `src/App.jsx` (teclas) y `src/components/Inspector.jsx` (botones).

| Tecla | Botón | Casilla (código en el archivo) |
|---|---|---|
| `X` | Identificada | `x` mina identificada, sin revelar |
| `⇧X` | Revelada | `X` mina revelada → pide recompensa |
| `1`–`6` sobre una mina revelada | — | recompensa: Plinko, Mines, Gachas, Cartas, SP, Esencias |
| `O` o `R` | Posible mina | `r` |
| `Q` | Nº seguro | `w` (`#`, número de valor desconocido) |
| `W` | Sin certeza | `e` (`–` rojo, seguro pero sin saber si es número) |
| `E` | Cero seguro | `q` (`–` blanco, 100 % cero pero sin picar) |
| `0` | Cero | `0` (`–` gris, cero ya picado) |
| `1`–`8` (fila superior) | — | número revelado |
| `Num 1`–`Num 8` (teclado numérico) | — | `k1`–`k8` número conocido, aún sin revelar |
| `⇧1`–`⇧8` | — | número conocido, alternativa si no tienes teclado numérico |
| `⌫` o `Supr` | — | borrar |
| flechas | — | mover entre casillas |
| `Esc` | — | cerrar el selector de recompensa |
| `Ctrl S` | — | guardar ahora |
| `Ctrl Z` / `Ctrl Y` (o `Ctrl ⇧Z`) | — | deshacer / rehacer |

Total = marcadas (`x`) + reveladas (`X`), contra el total de minas del mapa.

## Tokens del diseño

Los colores y fuentes de las variables del `.pen` están en `src/index.css` (`@theme`).
Equivalencias: `$text-primary → ink`, `$text-secondary → ink-2`, `$text-muted → ink-3`,
`$border → line`.

## Estructura

- `src/lib/cells.js` – tipos de casilla, nombres, colores de los números 1–8, estadísticas y estado del mapa
- `src/lib/codec.js` – letra de cada casilla en `mapas.json` (`encodeCell` / `decodeCell`)
- `src/lib/store.js` – mapas, guardado (archivo + localStorage + nube) e ids que no se reutilizan
- `src/components/CellGlyph.jsx` – símbolo y color de cada casilla (colores en `src/index.css`)
- `src/components/Inspector.jsx` – panel de casilla (botones Identificada, Revelada, Posible mina…)
- `src/components/mobile/` – versión para teléfono
- `src/components/modelo/` – panel Modelo (motor local) y escucha del juego
- `src/App.jsx` – selección, atajos de teclado y diálogos

`npm test` corre `scripts/*.test.mjs`: codec, reglas, completar, modelo y juego.

## Panel Modelo y escucha del juego
El panel **Modelo** habla con el motor local (`python bm2.py servir`, `127.0.0.1:8787`). El pago se calcula con la
fórmula real del juego: SP = 4·(S + seguras) + lo que pagan las minas SP. El plan toma las ventanas con SP esperado ≥ 75.
**Interruptor «Motor»** (arriba del panel Modelo): se recuerda por navegador. Apagado, Auditoría no le pide **nada** al motor
(ni el buzón del juego); úsalo cuando tengas Auditoría abierta en dos navegadores a la vez. El tablero y el guardado siguen igual.
El motor recuerda un latido por mapa del juego, y cada Auditoría toma el del mapa que tiene abierto.

La escucha del juego está siempre activa: las dinamitas que manda el script de Tampermonkey se dibujan en **morado** en el
mapa vinculado; se guardan con **Aprobar jugada** o se deshacen con **Rechazar**. Los picos (madera, hierro, diamante,
martillo y taladro) se dibujan directo en el tablero: son exploración y no entran en el plan (`Ctrl Z` los deshace).

La pestaña **Picos** sugiere dónde usar madera, hierro o diamante: las celdas que más afinan el SP esperado de las
ventanas de dinamita de alrededor, con el neto de cada pico y si están listos o en cooldown (lo manda el script).
Cada mapa se vincula una vez con el botón **Vincular con «nombre»**. El nombre lo pones tú al crear el mapa
(la app propone `Mapa N`).

## Publicar gratis en GitHub Pages

1. Crea un repo **público** en GitHub (p. ej. `auditoria-web`) y sube esta carpeta (`git init`, `git add .`, `git commit`, `git remote add origin …`, `git push -u origin main`).
2. En el repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Cada `git push` a `main` corre `.github/workflows/deploy.yml` (tests + build) y publica en `https://<usuario>.github.io/<repo>/` (este repo: `https://yotzuga.github.io/auditoria-web/`).

`data/*.json` está en `.gitignore`: tus mapas no se suben. En la página publicada hay que vincular `mapas.json` una vez (la dirección web cambia respecto a `localhost`).

## Nube (Firebase, gratis)
Guarda tus mapas en tu cuenta de Google con el mismo Ctrl S. Se configura con cuatro variables:
`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` y `VITE_FIREBASE_APP_ID`
(en `.env.local` en tu PC y en **Settings → Secrets and variables → Actions → Variables** del repo para la página publicada).
Firestore guarda un documento `mapas/<uid>` con el mismo JSON de `mapas.json` (ver `docs/FORMATO_MAPAS.md`).
Sin esas variables la app funciona igual que antes (archivo local / navegador) y ni descarga Firebase.

## Versión para teléfono (pantalla vertical)
Con menos de 768 px de ancho la app usa el diseño móvil de `Mineswepper.pen` ("Editando casilla" y "Mina revelada (recompensa)"):
tablero en un visor con zoom (botón `150 %`, pellizco con dos dedos, "Ver mapa completo"), números de fila/columna en los bordes,
minimapa (toca para saltar) y una hoja inferior para editar la casilla con flechas ‹ › para pasar a la anterior/siguiente.
En pantallas más anchas sigue el diseño de escritorio.
