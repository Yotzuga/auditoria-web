# Formato de `mapas.json` (Auditoría)

Archivo único, texto UTF-8. Lo escribe la app web; las herramientas de buscaminas solo lo **leen**.
Lector listo para Python: `mapas_json.py` (devuelve el mismo `g[(fila, col)] = (tipo, valor)` que `grid.py`).

## Estructura

```json
{
  "version": 1,
  "actual": "2",
  "mapas": {
    "2": {
      "nombre": "Mapa 2",
      "cols": 6,
      "filas": 3,
      "minas": 7,
      "creado": "2026-10-17T14:00:00-05:00",
      "editado": "2026-10-17T14:30:00-05:00",
      "tablero": [
        "0 1 k2 w x .",
        "q e r Xg X .",
        "8 . . . . Xs"
      ]
    }
  }
}
```

| Campo | Tipo | Significado |
|---|---|---|
| `version` | entero | Versión del formato (ahora `1`). Si no es 1, el lector debe negarse. |
| `actual` | texto | Llave del mapa abierto en la app. |
| `mapas` | objeto | Llave = número entero **como texto** (`"1"`, `"2"`, …), ordenadas numéricamente. |
| `nombre` | texto | Nombre visible. |
| `cols`, `filas` | entero > 0 | Dimensiones. **Ojo: `filas`, no `rows`.** |
| `minas` | entero > 0 | Total de minas del mapa (objetivo: reventar todas). |
| `creado`, `editado` | ISO 8601 con zona | Fechas. |
| `tablero` | lista de textos | Exactamente `filas` textos; cada uno con exactamente `cols` códigos separados por **un espacio**. |

Fila 1 = primera cadena, columna 1 = primer código (índices desde 1, como en la hoja). 

**No se guardan** (se calculan leyendo el tablero): marcadas (cantidad de `x`), reveladas (cantidad de `X…`), total = x + X frente a `minas`, conteo de recompensas (por sufijo de `X`), estado (vacío / en curso / terminado).

## Códigos de casilla

Fuente: `src/lib/codec.js` (letras), `src/components/CellGlyph.jsx` (dibujo) y `src/App.jsx` (teclas).
**La letra del archivo no es la tecla**: por ejemplo, la tecla `Q` guarda `w`.

| Código | Botón en la app | Se ve | Tecla | Hoja "Mine" | `grid.py` |
|---|---|---|---|---|---|
| `.` | sin definir | vacía | `⌫` / `Supr` | celda vacía | `E` |
| `0` | Cero | `–` gris | `0` | `-` negro | `K` |
| `1`–`8` | número revelado | número | `1`–`8` | número | `N`, val = n |
| `k1`–`k8` | número **conocido** en casilla sin revelar (seguro, valor deducido) | número, fondo oscuro | `Num 1`–`8` / `⇧1`–`⇧8` | *(nuevo)* | `H` + `known[(f,c)] = n` |
| `x` | Identificada (marcada, aún sin reventar) | `x` | `X` | `x` | `M`, val `'x'` |
| `X` | Revelada (reventada) | `X` | `⇧X` | `X` | `M`, val `'X'` |
| `Xp` `Xm` `Xg` `Xc` `Xs` `Xe` | Revelada + recompensa: **p**linko, **m**ines, **g**achas, **c**artas, **s**p, **e**sencias (`Xv`, el antiguo Variado, se lee como SP) | `X` | `⇧X` y luego `1`–`6` | `X` | `M` `'X'` + `rewards[(f,c)]` |
| `r` | Posible mina | `○` | `O` o `R` | `O` | `O` |
| `w` | Nº seguro (valor desconocido) | `#` | `Q` | `#` | `H` |
| `e` | Sin certeza (seguro, sin saber si es número) | `–` rojo | `W` | `-` rojo | `R` |
| `q` | Cero seguro (100 % cero, sin picar) | `–` blanco | `E` | `-` blanco | `W` |

Notas:
- La recompensa es solo el conteo por sufijo: la posición no importa, pero vive en la misma casilla que su `X`, así nunca se desincroniza de las minas.
- Un código desconocido debe **ignorarse con aviso**, o fallar claro si prefieres estrictez (`mapas_json.py` lanza `ValueError`).
- `k1–k8` es el único código sin equivalente en `grid.py`: si no te sirve, trátalo como `H`.

## Reglas de lectura
1. `json.load`, comprobar `version == 1`.
2. Elegir mapa: `mapas[actual]` o una llave dada.
3. `len(tablero) == filas`; cada fila `.split()` da `cols` códigos.
4. `R = filas`, `C = cols` (equivalen a las variables de entorno `GR` / `GC` de `grid.py`).

## Uso rápido

```python
from mapas_json import load_map
m = load_map('data/mapas.json')          # mapa "actual"
m = load_map('data/mapas.json', '24')    # uno concreto
g, R, C = m['g'], m['rows'], m['cols']
m['known'], m['rewards'], m['reward_counts'], m['total'], m['mines']
```

## Copia en la nube (Firebase)
Si usas la nube, Firestore guarda un documento `mapas/<uid>` con **este mismo JSON** (`version`, `actual`, `mapas`) más un contador `_rev` (revisión, solo para detectar conflictos). `bajar_mapas.py` lo baja a `data/mapas.json` sin el `_rev`.
