---
title: "Porting a Laravel app to Laravel for Go: an experiment"
description: "I ported a real Laravel 13 e-commerce app to the Laravel for Go beta with a coding agent, benchmarked it against PHP on Cloud Run, and came away impressed but patient."
pubDate: 2026-12-26
tags: ["Go", "Laravel", "PHP", "Cloud Run", "AI Agents", "Benchmarks"]
---

Laravel for Go (`go.laravel.com`) came out in beta this year, and I wanted to know whether it's a toy or something I'd actually use. Reading the docs wasn't going to tell me that, so I ran a test: take Vazel, a real Laravel 13 app (a B2B store for mechanical seals with an admin panel, a mobile API, quotes, mail and a blog), and port it to Go with a coding agent doing most of the typing.

I ran the Go version as a separate, private Cloud Run service against a copy of the database, so I could compare the two side by side.

## What the app looked like

This was not a hello-world. Before starting, the agent sized up the PHP side:

- ~130 routes across 37 controllers
- 118 Blade views (~10.5k lines)
- A Filament admin panel (48 files) plus Spatie media library
- Sanctum tokens for a mobile app, Socialite/Apple sign-in, Stripe, dompdf, 18 mailables, Cloud Tasks queues
- ~3.9k lines of migrations

Its first honest take was *"I'd hold off"*: Laravel for Go is at v0.2, the APIs can change before 1.0, and a lot of the risk sits in pieces that have **no Go equivalent at all** (Filament, Livewire, Blade components, the PHP-only packages). Controllers and models turned out to be the easy part, exactly as it predicted.

## How the port went

We worked in layers: models and migrations, then the mobile API, then web pages, then the admin, then deployment. A few things stood out:

- **The Laravel mental model carries over.** Routes, form requests, models, middleware, mail and jobs all have a recognizable Go shape. If you know Laravel, you can read a Laravel for Go codebase on day one.
- **The PHP habits that bite are subtle.** `$fillable`, lazy loading, soft deletes, `down()` migrations, listener auto-discovery and Carbon formats either don't exist or behave differently. Things like Go maps not keeping order (which reshuffled table columns in the app) or a decimal coming back as `"472.95"` instead of a number are the kind of bugs that compile fine and break the mobile app.
- **Parity checks were the real work.** We diffed responses against PHP: all 3,940 product size labels matched, and an end-to-end scenario run started at 41 of 62 steps matching before we chased down the rest.
- **No Filament means building an admin by hand.** That's the biggest cost by far. Laravel's ecosystem is the moat, not the language.

### What the code looks like

Here's the contact form's validation, the same rules on both sides. In PHP it's an array of strings:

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

In Laravel for Go, the form is a typed struct and each rule points at a real field:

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

And the handler reads almost the same as the controller, just with errors returned instead of thrown:

```go
func Submit(r *web.Request) *web.Response {
    form, err := r.Bind[Message]()
    if err != nil {
        return web.Fail(err)
    }
    if err := r.ValidateInto(&form); err != nil {
        return web.Fail(err)
    }
    // ... spam checks, send the mail ...
    return web.Back().With("success", lang.T(r, contacts.Sent))
}
```

It's more verbose, but a typo in a field name is now a compile error instead of a rule that silently never runs. That trade (more lines, fewer surprises) is the whole port in miniature.

## Benchmarks

### Locally (MacBook Air)

One request at a time, then 8 at once, same database. The home page took **6.5 ms in Go vs 73 ms in PHP** (564 vs 51 req/s). Across pages, Go was **5–18× faster per request** depending on the page and used roughly **a quarter of the memory** under load. Big caveat: PHP ran without config/route caching here, so a tuned setup narrows the gap.

### On Cloud Run

The Go service vs the existing PHP service, both on Cloud Run, on the same database server (Go read an identical copy of the data). "Server median" is Cloud Run's own request latency from the logs, so it excludes my network.

| Page | Server median, Go / PHP | Req/s at 8 concurrent, Go / PHP |
| --- | --- | --- |
| Home | 134 / 1,310 ms | 26 / 3.2 |
| Catalog (1.4 MB page) | 1,075 / 2,949 ms | 5.1 / 2.1 |
| Product page | 345 / 1,245 ms | 15 / 3.3 |
| Blog | 53 / 981 ms | 42 / 3.7 |
| `/up` health check | 2 / 1,241 ms | 98 / 3.9 |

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
<svg viewBox="0 0 640 294" role="img" aria-label="Server median latency on Cloud Run, Go vs PHP, lower is better. Home 134 vs 1,310 ms; Catalog 1,075 vs 2,949 ms; Product page 345 vs 1,245 ms; Blog 53 vs 981 ms; health check 2 vs 1,241 ms.">
<rect class="go" x="128" y="10" width="12" height="12" rx="3"/><text class="leg" x="146" y="20">Go</text><rect class="php" x="188" y="10" width="12" height="12" rx="3"/><text class="leg" x="206" y="20">PHP</text>
<line class="grid" x1="128.0" x2="128.0" y1="38" y2="270"/><text class="axis" x="128.0" y="286" text-anchor="middle">0 ms</text><line class="grid" x1="277.3" x2="277.3" y1="38" y2="270"/><text class="axis" x="277.3" y="286" text-anchor="middle">1,000 ms</text><line class="grid" x1="426.7" x2="426.7" y1="38" y2="270"/><text class="axis" x="426.7" y="286" text-anchor="middle">2,000 ms</text><line class="grid" x1="576.0" x2="576.0" y1="38" y2="270"/><text class="axis" x="576.0" y="286" text-anchor="middle">3,000 ms</text>
<text class="cat" x="118" y="61" text-anchor="end">Home</text><path class="go" d="M128,44 h16.0 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-16.0 z"><title>Home: Go 134 ms</title></path><text class="val" x="154.0" y="54">134 ms</text><path class="php" d="M128,59 h191.6 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-191.6 z"><title>Home: PHP 1,310 ms</title></path><text class="val" x="329.6" y="69">1,310 ms</text><text class="cat" x="118" y="109" text-anchor="end">Catalog</text><path class="go" d="M128,92 h156.5 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-156.5 z"><title>Catalog: Go 1,075 ms</title></path><text class="val" x="294.5" y="102">1,075 ms</text><path class="php" d="M128,107 h436.4 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-436.4 z"><title>Catalog: PHP 2,949 ms</title></path><text class="val" x="574.4" y="117">2,949 ms</text><text class="cat" x="118" y="157" text-anchor="end">Product page</text><path class="go" d="M128,140 h47.5 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-47.5 z"><title>Product page: Go 345 ms</title></path><text class="val" x="185.5" y="150">345 ms</text><path class="php" d="M128,155 h181.9 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-181.9 z"><title>Product page: PHP 1,245 ms</title></path><text class="val" x="319.9" y="165">1,245 ms</text><text class="cat" x="118" y="205" text-anchor="end">Blog</text><path class="go" d="M128,188 h3.9 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-3.9 z"><title>Blog: Go 53 ms</title></path><text class="val" x="141.9" y="198">53 ms</text><path class="php" d="M128,203 h142.5 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-142.5 z"><title>Blog: PHP 981 ms</title></path><text class="val" x="280.5" y="213">981 ms</text><text class="cat" x="118" y="253" text-anchor="end">/up health check</text><path class="go" d="M128,236 h0.0 a2,2 0 0 1 2,2 v9 a2,2 0 0 1 -2,2 h-0.0 z"><title>/up health check: Go 2 ms</title></path><text class="val" x="136.0" y="246">2 ms</text><path class="php" d="M128,251 h181.3 a4,4 0 0 1 4,4 v5 a4,4 0 0 1 -4,4 h-181.3 z"><title>/up health check: PHP 1,241 ms</title></path><text class="val" x="319.3" y="261">1,241 ms</text>
</svg>
<figcaption>Server median latency on Cloud Run (lower is better). Same database server, same pages.</figcaption>
</figure>

Go served the whole test from **one instance**; PHP scaled out to six.

Now the honest part, because these numbers flatter Go more than they should:

- **The PHP setup was clearly not tuned.** 1.2 seconds for `/up`, which does nothing, means most of PHP's time was php-fpm/nginx overhead, not page work. A well-configured PHP app would close a lot of this gap. Go's real advantage is that it's fast *without* tuning.
- **Both apps were far from the database.** The services ran in `us-central1` while Postgres lived in `us-south1`. After moving things next to the database, query-heavy pages got ~30% faster in *both* apps (catalog in Go went 800 → 512 ms measured from my Mac).
- **Concurrency on a small shared-CPU tier was noisy.** On one rerun Go's throughput on the home page dropped (26 → 16 req/s), probably cold DB memory or CPU throttling. One benchmark run isn't a conclusion.

So "Go is 10× faster than PHP" isn't the takeaway. A more accurate one: **a single small Go binary gave consistently low latency and memory out of the box, on the same infrastructure, with no tuning.** That matters a lot on Cloud Run, where you pay for instances and cold starts.

## The bigger thought: languages in the age of coding agents

This is the part I keep thinking about. We picked PHP, Python and Ruby partly because they're pleasant for *humans to write*. If an agent writes most of the code, that argument gets weaker. Why pay the runtime cost for writing comfort nobody is using?

I think there's something to that, but it's only half true:

- **Humans still read, review and debug the code.** The language has to be one *you* can review confidently at 2am during an incident. Go is good here: boring, explicit, no magic. But that's a reason to pick Go, not proof that "language doesn't matter anymore."
- **Agents like strict languages.** The compiler caught a steady stream of mistakes (`go vet` errors, wrong types, missing functions) before anything ran. In PHP, the same mistakes would have shown up at runtime. A typed, compiled language gives the agent a fast feedback loop, and I think that's the strongest argument for this direction.
- **The ecosystem doesn't port itself.** Agents can translate a controller in seconds. They can't conjure a mature admin framework, a media library and years of edge-case fixes. That's where most of the effort went.

My current take: coding agents shrink the cost of using a "harder" but faster language, so we'll probably see more teams pick Go or Rust for things they'd have built in a scripting language before. I wouldn't say slow languages are dead, just that "it's easier to write" counts for less when you're not the one writing it.

## Verdict

The technology is **promising**. Laravel for Go gets the hard part right: it feels like Laravel. The performance and memory profile on Cloud Run is excellent, and pairing it with a coding agent made a port this size feasible as an experiment rather than a quarter-long project.

But it's **v0.2 beta**. APIs will change before 1.0, key pieces of the PHP ecosystem have no equivalent yet, and every behavioral difference is a potential production bug. My recommendation: **experiment with it, use it for new side services or internal tools, and wait for stable releases before migrating anything important.** I'll be rerunning these benchmarks when 1.0 lands.
