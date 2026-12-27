---
title: "Construyendo un SaaS multi-tenant en GCP con Terraform"
description: "Cómo resolví el aislamiento por organización en Cloud Run y Cloud SQL: aprovisionamiento, ruteo y los tradeoffs del modelo silo."
pubDate: 2026-04-10
tags: ["GCP", "Terraform", "Django", "Arquitectura"]
---

Cuando empecé a construir Aindez, la primera gran decisión de arquitectura fue: **¿cómo aíslas a los tenants?**

Hay tres modelos comunes: pooled (base de datos y esquema compartidos), silo (una base de datos por tenant) y un híbrido. Me fui por el silo completo: cada organización tiene su propia instancia de Cloud SQL y su propio servicio de Cloud Run.

## Por qué silo

El dominio de RR. HH., ATS y CRM implica datos sensibles de empleados. El silo te da:

- Aislamiento real de datos: un bug en el tenant A no puede filtrar datos al tenant B
- Escalamiento independiente: una organización grande no le quita recursos a una chica
- Recuperación ante desastres más limpia: puedes restaurar un solo tenant sin tocar a los demás

El costo es dinero y complejidad operativa. A escala pequeña, pagas N instancias de Cloud SQL ociosas en lugar de una. Es una apuesta a que los beneficios de cumplimiento y aislamiento valen la pena desde el inicio.

## Aprovisionamiento con Terraform

Cada tenant tiene su propio workspace de Terraform. El módulo crea:

- Una instancia de Cloud SQL (Postgres 15, IP privada)
- Un servicio de Cloud Run que apunta a la imagen de contenedor compartida
- Los permisos de IAM para la cuenta de servicio
- Un trigger de Cloud Build para volver a desplegar cuando se sube una imagen nueva

Lo más difícil fueron los callbacks. Cloud Build es asíncrono: lanzas un build y corre en segundo plano. Necesitaba que el flujo de aprovisionamiento esperara a que el primer deploy terminara bien antes de marcar la organización como lista. La solución fue un webhook: al terminar, Cloud Build hace un POST a un endpoint de FastAPI, que actualiza el estado de la organización y dispara la configuración posterior.

## Cómo llegan las peticiones al backend correcto

La capa de proxy (FastAPI en Railway) está delante de todos los backends de las organizaciones. En cada petición:

1. Lee el header `X-Org-Slug` (o lo saca del subdominio)
2. Busca la URL de Cloud Run de esa organización en una pequeña tabla de ruteo
3. Reenvía la petición, quitando los headers internos

Así, la lógica para identificar la organización vive en un solo lugar. Los backends no necesitan saber que están en un sistema multi-tenant: solo atienden a una organización.

## Qué haría diferente

El modelo de una instancia de Cloud SQL por organización se vuelve caro rápido. En un proyecto nuevo probablemente empezaría con una sola instancia de Cloud SQL con aislamiento por esquema (un esquema de Postgres por tenant), y movería a silo completo solo a los tenants que lo necesiten. Así conservas la opción sin pagar el costo fijo desde el principio.
