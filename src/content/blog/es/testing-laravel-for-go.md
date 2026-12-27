---
title: "Portando una app de Laravel a Laravel for Go: un experimento"
description: "Porté una app real de e-commerce en Laravel 13 al beta de Laravel for Go con un coding agent, la comparé contra PHP en Cloud Run y terminé impresionado, pero con paciencia."
pubDate: 2026-12-26
tags: ["Go", "Laravel", "PHP", "Cloud Run", "Agentes de IA", "Benchmarks"]
---

Laravel for Go (`go.laravel.com`) salió en beta este año y quería saber si es un juguete o algo que de verdad usaría. Leer la documentación no me lo iba a decir, así que hice una prueba: tomar Vazel, una app real en Laravel 13 (una tienda B2B de sellos mecánicos con panel de administración, API móvil, cotizaciones, correos y blog), y portarla a Go con un coding agent escribiendo la mayor parte del código.

Corrí la versión en Go como un servicio privado y separado en Cloud Run, contra una copia de la base de datos, para comparar las dos lado a lado.

## Cómo era la app

Esto no era un hola mundo. Antes de empezar, el agente midió el lado de PHP:

- ~130 rutas en 37 controllers
- 118 vistas Blade (~10.5k líneas)
- Un panel de administración en Filament (48 archivos) más Spatie media library
- Tokens de Sanctum para una app móvil, login con Socialite y Apple, Stripe, dompdf, 18 mailables y colas con Cloud Tasks
- ~3.9k líneas de migraciones

Su primera opinión honesta fue *"yo esperaría"*: Laravel for Go está en la v0.2, las APIs pueden cambiar antes de la 1.0 y buena parte del riesgo está en piezas que **no tienen equivalente en Go** (Filament, Livewire, los componentes de Blade, los paquetes que solo existen en PHP). Los controllers y los modelos resultaron ser la parte fácil, tal como lo predijo.

## Cómo fue el port

Trabajamos por capas: modelos y migraciones, luego la API móvil, luego las páginas web, luego el admin y al final el deploy. Algunas cosas destacaron:

- **El modelo mental de Laravel se mantiene.** Rutas, form requests, modelos, middleware, correos y jobs tienen una forma reconocible en Go. Si sabes Laravel, puedes leer un proyecto de Laravel for Go desde el primer día.
- **Los hábitos de PHP que muerden son sutiles.** `$fillable`, lazy loading, soft deletes, las migraciones `down()`, el auto-descubrimiento de listeners y los formatos de Carbon no existen o se comportan distinto. Cosas como que los maps de Go no guardan el orden (lo que revolvió columnas de tablas en la app) o que un decimal regrese como `"472.95"` en lugar de un número son el tipo de bug que compila bien y rompe la app móvil.
- **El trabajo real fue verificar que todo coincidiera.** Comparamos las respuestas contra PHP: las 3,940 etiquetas de medidas de productos coincidieron, y una prueba de punta a punta empezó con 41 de 62 pasos iguales antes de corregir el resto.
- **Sin Filament hay que construir el admin a mano.** Ese es por mucho el costo más grande. La ventaja de Laravel es su ecosistema, no el lenguaje.

### Cómo se ve el código

Esta es la validación del formulario de contacto, con las mismas reglas en ambos lados. En PHP es un arreglo de strings:

```php
$rules = [
    'empresa'       => 'nullable|string|max:150',
    'telefono'      => 'nullable|string|max:30',
    'tipo_consulta' => 'required|in:cotizacion,asesoria,distribucion,soporte,otro',
    'mensaje'       => 'required|string|max:2000',
];

if (!Auth::check()) {
    $rules['nombre'] = 'required|string|max:100';
    $rules['email']  = 'required|email|max:255';
}

$request->validate($rules);
```

En Laravel for Go, el formulario es un struct con tipos y cada regla apunta a un campo real:

```go
type Message struct {
    Nombre       string  `json:"nombre"`
    Email        string  `json:"email"`
    Empresa      *string `json:"empresa"`
    Telefono     *string `json:"telefono"`
    TipoConsulta string  `json:"tipo_consulta"`
    Mensaje      string  `json:"mensaje"`
}

func (f *Message) Rules(r *web.Request) (validation.Rules, error) {
    m := lang.Validation(r)
    fields := []validation.FieldRules{
        rule.Field(&f.Empresa, m.String(), m.MaxText(150)),
        rule.Field(&f.Telefono, m.String(), m.MaxText(30)),
        rule.Field(&f.TipoConsulta, m.Required(), m.In(contacts.Kinds...)),
        rule.Field(&f.Mensaje, m.Required(), m.String(), m.MaxText(2000)),
    }
    if models.CurrentUser(r) == nil {
        fields = append(fields,
            rule.Field(&f.Nombre, m.Required(), m.String(), m.MaxText(100)),
            rule.Field(&f.Email, m.Required(), m.Email(), m.MaxText(255)),
        )
    }
    return validation.For(f, fields...), nil
}
```

Y el handler se lee casi igual que el controller, solo que los errores se regresan en lugar de lanzarse:

```go
func Submit(r *web.Request) *web.Response {
    form, err := r.Bind[Message]()
    if err != nil {
        return web.Fail(err)
    }
    if err := r.ValidateInto(&form); err != nil {
        return web.Fail(err)
    }
    // ... filtros de spam, enviar el correo ...
    return web.Back().With("success", lang.T(r, contacts.Sent))
}
```

Es más largo, pero un error de dedo en el nombre de un campo ahora es un error de compilación y no una regla que nunca corre sin que nadie se entere. Ese intercambio (más líneas, menos sorpresas) resume todo el port.

## Mediciones

### En local (MacBook Air)

Una petición a la vez y luego 8 al mismo tiempo, con la misma base de datos. La página de inicio tardó **6.5 ms en Go contra 73 ms en PHP** (564 contra 51 peticiones por segundo). Según la página, Go fue **de 5 a 18 veces más rápido por petición** y usó más o menos **una cuarta parte de la memoria** bajo carga. Advertencia importante: aquí PHP corrió sin caché de configuración ni de rutas, así que con un setup afinado la diferencia se reduce.

### En Cloud Run

El servicio en Go contra el servicio en PHP que ya existía, los dos en Cloud Run y en el mismo servidor de base de datos (Go leía una copia idéntica de los datos). La "mediana en servidor" es la latencia que registra el propio Cloud Run en sus logs, así que no incluye mi red.

| Página | Mediana en servidor, Go / PHP | Peticiones/s con 8 simultáneas, Go / PHP |
| --- | --- | --- |
| Inicio | 134 / 1,310 ms | 26 / 3.2 |
| Catálogo (página de 1.4 MB) | 1,075 / 2,949 ms | 5.1 / 2.1 |
| Página de producto | 345 / 1,245 ms | 15 / 3.3 |
| Blog | 53 / 981 ms | 42 / 3.7 |
| `/up` (health check) | 2 / 1,241 ms | 98 / 3.9 |

<figure class="viz-root">
<style>
.viz-root { --series-1:#338ced; --series-2:#e76624; margin:2rem 0; }
[data-theme="light"] .viz-root { --series-1:#257de0; --series-2:#f47230; }
.viz-root svg { width:100%; height:auto; display:block; font-family:inherit; }
.viz-root .go { fill:var(--series-1); }
.viz-root .php { fill:var(--series-2); }
.viz-root path:hover { opacity:.8; }
.viz-root .grid { stroke:var(--border); stroke-width:1; }
.viz-root .axis, .viz-root .val { fill:var(--muted); font-size:11px; }
.viz-root .cat, .viz-root .leg { fill:var(--fg); font-size:12px; }
.viz-root figcaption { color:var(--muted); font-size:.8rem; margin-top:.5rem; text-align:center; }
</style>
<svg viewBox="0 0 640 294" role="img" aria-label="Mediana de latencia en servidor en Cloud Run, Go contra PHP, menos es mejor. Inicio 134 contra 1,310 ms; Catálogo 1,075 contra 2,949 ms; Página de producto 345 contra 1,245 ms; Blog 53 contra 981 ms; health check 2 contra 1,241 ms.">
<rect class="go" x="128" y="10" width="12" height="12" rx="3"/><text class="leg" x="146" y="20">Go</text><rect class="php" x="188" y="10" width="12" height="12" rx="3"/><text class="leg" x="206" y="20">PHP</text>
<line class="grid" x1="128.0" x2="128.0" y1="38" y2="270"/><text class="axis" x="128.0" y="286" text-anchor="middle">0 ms</text><line class="grid" x1="277.3" x2="277.3" y1="38" y2="270"/><text class="axis" x="277.3" y="286" text-anchor="middle">1,000 ms</text><line class="grid" x1="426.7" x2="426.7" y1="38" y2="270"/><text class="axis" x="426.7" y="286" text-anchor="middle">2,000 ms</text><line class="grid" x1="576.0" x2="576.0" y1="38" y2="270"/><text class="axis" x="576.0" y="286" text-anchor="middle">3,000 ms</text>
<text class="cat" x="118" y="61" text-anchor="end">Inicio</text><path class="go" d="M128,44 h16.0 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-16.0 z"><title>Inicio: Go 134 ms</title></path><text class="val" x="154.0" y="54">134 ms</text><path class="php" d="M128,59 h191.6 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-191.6 z"><title>Inicio: PHP 1,310 ms</title></path><text class="val" x="329.6" y="69">1,310 ms</text><text class="cat" x="118" y="109" text-anchor="end">Catálogo</text><path class="go" d="M128,92 h156.5 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-156.5 z"><title>Catálogo: Go 1,075 ms</title></path><text class="val" x="294.5" y="102">1,075 ms</text><path class="php" d="M128,107 h436.4 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-436.4 z"><title>Catálogo: PHP 2,949 ms</title></path><text class="val" x="574.4" y="117">2,949 ms</text><text class="cat" x="118" y="157" text-anchor="end">Página de producto</text><path class="go" d="M128,140 h47.5 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-47.5 z"><title>Página de producto: Go 345 ms</title></path><text class="val" x="185.5" y="150">345 ms</text><path class="php" d="M128,155 h181.9 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-181.9 z"><title>Página de producto: PHP 1,245 ms</title></path><text class="val" x="319.9" y="165">1,245 ms</text><text class="cat" x="118" y="205" text-anchor="end">Blog</text><path class="go" d="M128,188 h3.9 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-3.9 z"><title>Blog: Go 53 ms</title></path><text class="val" x="141.9" y="198">53 ms</text><path class="php" d="M128,203 h142.5 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-142.5 z"><title>Blog: PHP 981 ms</title></path><text class="val" x="280.5" y="213">981 ms</text><text class="cat" x="118" y="253" text-anchor="end">/up (health check)</text><path class="go" d="M128,236 h0.0 a2,2 0 0 1 2,2 v9 a2,2 0 0 1 -2,2 h-0.0 z"><title>/up (health check): Go 2 ms</title></path><text class="val" x="136.0" y="246">2 ms</text><path class="php" d="M128,251 h181.3 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-181.3 z"><title>/up (health check): PHP 1,241 ms</title></path><text class="val" x="319.3" y="261">1,241 ms</text>
</svg>
<figcaption>Mediana de latencia en servidor en Cloud Run (menos es mejor). Mismo servidor de base de datos, mismas páginas.</figcaption>
</figure>

Go atendió toda la prueba con **una sola instancia**; PHP escaló a seis.

Ahora la parte honesta, porque estos números favorecen a Go más de lo que deberían:

- **El setup de PHP claramente no estaba afinado.** Tardar 1.2 segundos en `/up`, que no hace nada, significa que la mayor parte del tiempo de PHP era overhead de php-fpm y nginx, no trabajo de la página. Una app de PHP bien configurada cerraría buena parte de esta diferencia. La ventaja real de Go es que es rápido *sin* afinarlo.
- **Las dos apps estaban lejos de la base de datos.** Los servicios corrían en `us-central1` y Postgres estaba en `us-south1`. Al mover todo junto a la base de datos, las páginas con muchas consultas se volvieron ~30% más rápidas en *ambas* apps (el catálogo en Go pasó de 800 a 512 ms, medido desde mi Mac).
- **La concurrencia en un tier chico de CPU compartida fue inestable.** En una segunda corrida, el throughput de Go en la página de inicio bajó (de 26 a 16 peticiones por segundo), probablemente por la memoria fría de la base de datos o por límites de CPU. Una sola corrida no es una conclusión.

Así que la conclusión no es "Go es 10 veces más rápido que PHP". Una más precisa: **un binario pequeño de Go dio latencia y memoria bajas y consistentes desde el inicio, en la misma infraestructura y sin afinar nada.** Eso importa mucho en Cloud Run, donde pagas por instancias y por arranques en frío.

## La reflexión más grande: los lenguajes en la era de los coding agents

Esta es la parte en la que sigo pensando. Elegimos PHP, Python y Ruby en parte porque son agradables *para que los escriban personas*. Si un agente escribe la mayor parte del código, ese argumento pierde fuerza. ¿Para qué pagar el costo en rendimiento por una comodidad al escribir que nadie está usando?

Creo que hay algo de cierto en eso, pero solo es la mitad:

- **Las personas siguen leyendo, revisando y depurando el código.** El lenguaje tiene que ser uno que *tú* puedas revisar con confianza a las 2 de la mañana durante un incidente. Go es bueno en eso: aburrido, explícito y sin magia. Pero eso es una razón para elegir Go, no una prueba de que "el lenguaje ya no importa".
- **A los agentes les sirven los lenguajes estrictos.** El compilador atrapó un flujo constante de errores (fallos de `go vet`, tipos incorrectos, funciones que no existían) antes de que algo corriera. En PHP, esos mismos errores habrían aparecido en ejecución. Un lenguaje tipado y compilado le da al agente retroalimentación rápida, y creo que ese es el argumento más fuerte a favor de esta dirección.
- **El ecosistema no se porta solo.** Un agente puede traducir un controller en segundos. No puede inventar un framework de administración maduro, una librería de media y años de correcciones de casos raros. Ahí se fue la mayor parte del esfuerzo.

Mi opinión por ahora: los coding agents reducen el costo de usar un lenguaje "más difícil" pero más rápido, así que probablemente veremos más equipos elegir Go o Rust para cosas que antes habrían hecho en un lenguaje de scripting. No diría que los lenguajes lentos están muertos, solo que "es más fácil de escribir" pesa menos cuando no eres tú quien lo escribe.

## Veredicto

La tecnología es **prometedora**. Laravel for Go acierta en lo difícil: se siente como Laravel. El rendimiento y el uso de memoria en Cloud Run son excelentes, y combinarlo con un coding agent hizo posible portar una app de este tamaño como experimento y no como un proyecto de un trimestre.

Pero es una **beta v0.2**. Las APIs van a cambiar antes de la 1.0, piezas clave del ecosistema de PHP todavía no tienen equivalente y cada diferencia de comportamiento es un posible bug en producción. Mi recomendación: **experimenta con él, úsalo para servicios nuevos o herramientas internas, y espera a las versiones estables antes de migrar algo importante.** Voy a repetir estas mediciones cuando salga la 1.0.
