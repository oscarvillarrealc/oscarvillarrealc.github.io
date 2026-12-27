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
