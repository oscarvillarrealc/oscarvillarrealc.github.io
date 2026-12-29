# Mac clásico: sistema de diseño

Ruta: `/` (la versión anterior vive en `/modern`). Un escritorio de computadora personal de finales de los 80, en 1 bit.
El contenido vive en `src/data/portfolio.ts`; aquí solo se define cómo se ve y se comporta.

## Principios
1. **1 bit.** Solo `#000` y `#fff`. El gris se logra con tramado, nunca con un color ni con opacidad.
2. **Todo es un objeto.** Las secciones son íconos, carpetas, documentos o accesorios, no bloques de una landing.
3. **Legible primero.** La fuente retro es para la interfaz; los párrafos usan una sans normal a 14px.
4. **Mejora progresiva.** Sin JavaScript o en pantallas de menos de 800px, todo es una lista de ventanas apiladas.

## Tokens
| Token | Valor | Uso |
|---|---|---|
| `--k` / `--w` | `#000` / `#fff` | Tinta y papel |
| `--gray` | Tablero de ajedrez de 1px | Escritorio, scrollbars, medidores |
| `--chrome` | ChicagoFLF | Menús, títulos, botones |
| `--body` | Geneva, Verdana | Texto e íconos |
| `--bar-h` | 24px (44px en móvil) | Barra de menús |

Tamaños: 12px datos, 14px interfaz y texto, 16px rol, 26px nombre. La fuente retro nunca lleva negritas.
Bordes de 1px. Sombra dura de `1px 1px 0`. Radio solo en botones (8px).

## Componentes
- **Ventana:** barra de 21px con franjas. La inactiva pierde las franjas y el botón de cerrar.
- **Barra de información:** debajo del título, 12px, cierra con línea doble.
- **Ícono:** retícula de 24×24 mostrada a 48px, etiqueta sobre blanco. Hover y foco invierten la etiqueta.
- **Logo de tecnología:** el logo real en 1 bit, 24px en listas y 48px en educación y certificaciones. Vive en `src/data/pixel-logos.json`; si falta uno, sale un cuadrito.
- **Botón:** redondeado, borde de 1px. El principal lleva un anillo de 3px. Solo uno por ventana.
- **Menú:** el elemento activo se invierte a negro. Separadores punteados.
- **Medidor:** barra tramada, tomada del uso de memoria. Se usa para idiomas.
- **Entrada del blog:** documento de 720px (pantalla completa en móvil). Código en Monaco sin colores; en las gráficas, la primera serie va en negro y la segunda en tramado.
- **Foto:** tramado Atkinson a 200px, mostrada 1:1 con `image-rendering: pixelated`.

## Movimiento
- Abrir y cerrar: un contorno viaja entre el ícono y la ventana en 180ms, en 6 pasos.
- Arrastrar y redimensionar: se mueve solo el contorno; la ventana salta al soltar.
- Sin fades ni curvas suaves. Con `prefers-reduced-motion` no hay animación al abrir.

## Interacción
- Un clic abre (no doble clic), para que nadie se quede atorado.
- `Esc` cierra la ventana al frente. Las flechas recorren los menús. El foco vuelve al ícono de origen.

## No hacer
- Nada de logos, íconos ni nombres de Apple: los íconos son dibujos propios y la marca es "OV".
- Nada de color, degradados, desenfoques, ni logos de tecnologías a color.
- Nada de texto largo en la fuente retro.
