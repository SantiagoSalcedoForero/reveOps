# reveOps — rama `genio`

Esta es la rama de trabajo de Andres Ospina (@MalditoGenio) sobre el CRM que armo Santiago Salcedo Forero. La rama `main` queda intacta como base de Santiago, todo lo experimental vive aqui.

> Si llegaste a esta rama por error, devuelvete a `main`. Aqui va a haber capas growth, integraciones extras y experimentos con agentes que pueden romper el flujo principal.

---

## Tabla de contenido

- [Que es reveOps](#que-es-reveops)
- [Stack](#stack)
- [Que ya esta funcionando](#que-ya-esta-funcionando)
- [Setup local](#setup-local)
- [Variables de entorno](#variables-de-entorno)
- [Supabase: DB, schema y storage](#supabase-db-schema-y-storage)
- [Google OAuth (Gmail + Calendar)](#google-oauth-gmail--calendar)
- [Bot WhatsApp](#bot-whatsapp)
- [Cron jobs](#cron-jobs)
- [Deploy en Netlify](#deploy-en-netlify)
- [Deploy en Railway (alternativa)](#deploy-en-railway-alternativa)
- [Workflow de la rama genio](#workflow-de-la-rama-genio)
- [Que NO va aca](#que-no-va-aca)
- [Roadmap rama genio](#roadmap-rama-genio)
- [Estado al 2026-04-18](#estado-al-2026-04-18)

---

## Que es reveOps

CRM custom que Santiago armo en una semana para reemplazar HubSpot ("la peor porqueria de CRM que existe en el planeta Tierra", segun el). Enterprise-grade, multi-modulo:

- Pipeline lead → contacto → deal → cotizacion → cierre → documentacion
- Bot WhatsApp que califica, agenda y separa tickets por monto (>500k COP a humano, <500k a cierre automatico con comision 10%)
- Analitica con ciclo de venta real por etapa, ignorando etapas saltadas
- Proyeccion de ingresos por Q (cotizacion x conversion historica x fecha estimada de cierre)
- Modulo CTR Optimization que jala Google Search Console, genera prompts y mide impacto a 15 dias
- Enrichment de leads (email + telefono + DISC + icebreakers) por ~$1 USD por contacto
- Recordatorios automaticos 30 y 15 minutos antes de reunion (WhatsApp + email)
- Auditoria de consentimientos (Ley 1581 Colombia / GDPR) con records inmutables
- Soft-delete + papelera de reciclaje
- Agente CEO con OpenAI (reportes semanales, CTR optimizer)

---

## Stack

| Capa | Tecnologia |
|---|---|
| Framework | Next.js 16.2.3 (App Router) |
| Runtime | React 19.2.4 + TypeScript 5 |
| DB | Supabase (Postgres) — `@supabase/supabase-js` 2.103, `@supabase/ssr` 0.10 |
| Auth | Supabase Auth + Google OAuth (scopes Gmail + Calendar) |
| Styling | Tailwind 4 (`@tailwindcss/postcss`) |
| UI | shadcn-style components, Lucide icons, Recharts |
| Drag & drop | `@hello-pangea/dnd` (Kanban) |
| Validacion | Zod 4 |
| Testing | Vitest 4 |
| Storage | Supabase Storage (bucket `avatars`) |
| Hosting actual | Vercel + Vercel Cron |
| Hosting target (rama genio) | **Netlify** + Supabase + (alternativa: Railway) |

---

## Que ya esta funcionando

### Modulos del CRM (rutas en `src/app/(crm)/`)

- `dashboard` — resumen ejecutivo
- `pipeline` — Kanban de deals (drag & drop, lost reasons, stage history)
- `leads` — pipeline de leads + scoring automatico (15 puntos max, clasifica NO_CALIFICA / TIBIO / CALIFICADO / VIP)
- `contacts` — contactos vinculados a leads, flag `is_client`
- `companies` — registro con auto-creacion por dominio + auto-fetch de logo via favicon API
- `competitors` — mapeo de competencia
- `quotations` — cotizaciones con line items y seats
- `tasks` — tareas con colaboradores
- `calendar` — vistas dia/semana/mes/trimestre con outcome de eventos
- `chats` — inbox de conversaciones del bot
- `bot-analytics` — costos + conversaciones WhatsApp
- `analytics` — CAC, LTV, funnel, lifecycle, financiero
- `ceo` — agente AI (reporte semanal, CTR optimizer)
- `admin/consent` — auditoria de consentimientos (Ley 1581)
- `admin/trash` — papelera de soft-delete
- `profile` — perfil de usuario

### API routes (`src/app/api/`)

| Ruta | Que hace | Auth |
|---|---|---|
| `POST /api/bot-proxy` | Forward generico al bot WhatsApp | API key |
| `POST /api/ceo` | Agente CEO (reportes + CTR), `maxDuration=300s` | Role admin/ceo |
| `POST /api/public/lead` | Webhook publico para crear leads (con consent trail) | API key SHA256 |
| `POST /api/gmail/sync` | Sync manual de Gmail del usuario | Sesion |
| `POST /api/upload-avatar` | Upload a Supabase Storage (profile/lead/contact/company) | Sesion |
| `POST /api/upload-document` | Upload de documentos de deal | Sesion |
| `POST /api/upload-deal-document` | Upload de cotizacion al deal | Sesion |
| `GET /api/cron/sync-emails` | Cron Gmail sync (cada 10min) | `CRON_SECRET` |
| `GET /api/cron/detect-demo-bookings` | Cron deteccion bookings (cada 15min) | `CRON_SECRET` |
| `GET /api/cron/auto-followup-tasks` | Cron creacion tareas follow-up (cada 30min) | `CRON_SECRET` |

---

## Setup local

### Prerequisitos

- Node 20 LTS o superior
- npm 10+ (o pnpm/yarn/bun, este repo usa npm)
- Cuenta Supabase (free tier sirve para dev)
- Cuenta Google Cloud (OAuth credentials)
- Acceso al bot WhatsApp (URL provista por Santiago) — opcional para dev local

### Paso a paso

```bash
# 1. Clonar y pararse en la rama
git clone git@github.com:SantiagoSalcedoForero/reveOps.git
cd reveOps
git checkout genio

# 2. Dependencias
npm install

# 3. Crear .env.local con las variables (ver siguiente seccion)
cp .env.example .env.local 2>/dev/null || touch .env.local
# Editar .env.local con tus credenciales

# 4. Aplicar migraciones de Supabase (ver seccion Supabase)
# Opcion A: Supabase CLI
supabase link --project-ref <project-ref>
supabase db push

# Opcion B: Ejecutar manual desde supabase/migrations/ en orden cronologico

# 5. Levantar dev server
npm run dev
# Abre http://localhost:3000
```

### Scripts disponibles

```bash
npm run dev      # Next dev server (con turbopack si esta configurado)
npm run build    # Build de produccion
npm run start    # Servidor de produccion (despues de build)
npm run lint     # ESLint
```

---

## Variables de entorno

Crear `.env.local` en la raiz. NO committear (esta en `.gitignore`).

```bash
# === Supabase (obligatorias) ===
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # Server-only, ojo con esto

# === Google OAuth (obligatorias para login) ===
GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxx

# Dominio permitido para login (default: verifty.com)
# Andres: cambiar a andresospina.co o dejar lista separada por coma
ALLOWED_EMAIL_DOMAIN=andresospina.co

# === Bot WhatsApp (opcional en dev) ===
NEXT_PUBLIC_BOT_API_URL=https://bot.verifty.com   # Default si no se setea
BOT_ADMIN_API_TOKEN=xxxxx                          # Para ops administrativas del bot

# === Agente CEO (OpenAI) ===
CEO_API_KEY=sk-...                                 # Key del proveedor LLM (OpenAI)

# === Webhook publico de leads ===
# La key real se guarda hasheada en BD (api_keys table). Generar con:
# node scripts/generate-api-key.mjs

# === Cron secret (Vercel) ===
CRON_SECRET=<random-string-largo>                  # Verificacion en headers x-vercel-cron-secret

# === En Netlify ===
# Para los crons en Netlify hay que usar otra estrategia (ver seccion Netlify)
```

**Tip:** las keys publicas (`NEXT_PUBLIC_*`) se exponen al browser. NO meter ahi nada sensible.

---

## Supabase: DB, schema y storage

### Setup nuevo proyecto

1. Crear proyecto en [supabase.com](https://supabase.com)
2. Copiar `URL`, `anon key` y `service_role key` al `.env.local`
3. En Supabase → Authentication → Providers → activar Google con tu `GOOGLE_CLIENT_ID` / `SECRET`
4. En Supabase → Storage → crear bucket `avatars` (publico)
5. Aplicar migraciones (ver abajo)

### Aplicar migraciones

24 migraciones SQL en `supabase/migrations/`. Aplicar EN ORDEN cronologico (los nombres tienen prefijo de fecha):

```bash
# Opcion A: Supabase CLI (recomendado)
brew install supabase/tap/supabase
supabase link --project-ref <tu-project-ref>
supabase db push

# Opcion B: SQL editor de Supabase Studio
# Copy-paste cada archivo en orden, desde 20260413_* hasta 20260417_*
```

### Tablas principales

`profiles`, `leads`, `contacts`, `companies`, `deals`, `tasks`, `task_collaborators`, `calendar_events`, `quotations`, `quotation_items`, `activities`, `consent_records`, `deleted_entities`, `api_keys`, `whatsapp_conversations`, `competitors`, `deal_contacts`, `deal_leads`.

### Triggers importantes

- **`leads_dedup_trigger`** — evita duplicados por email
- **`company_dedup_by_name`** — evita duplicados por nombre
- **`auto_company_by_domain`** — auto-crea empresa al detectar dominio nuevo en lead
- **`auto_company_logo`** — fetchea logo via Google Favicons API
- **`whatsapp_implicit_consent`** — al crear conversacion WhatsApp, crea record de consentimiento

### Storage

Bucket `avatars` (publico) — perfiles, leads, contactos, logos de empresa.

### RLS (Row Level Security)

No hay policies explicitas en las migraciones. Probablemente estan en Supabase UI o requieren auditoria. **Ojo cuando productivices con mas de un usuario**: revisar policies por tabla antes de abrir el CRM a un equipo.

---

## Google OAuth (Gmail + Calendar)

### Crear credenciales

1. [Google Cloud Console](https://console.cloud.google.com) → APIs & Services → Credentials → OAuth client ID
2. Tipo: **Web application**
3. Authorized redirect URIs:
   - `http://localhost:3000/auth/callback` (dev)
   - `https://<tu-dominio>.netlify.app/auth/callback` (preview)
   - `https://<tu-dominio>/auth/callback` (prod)
4. Activar APIs:
   - Gmail API
   - Google Calendar API
5. OAuth consent screen → agregar scopes: `email`, `profile`, `gmail.modify`, `calendar`

### Como funciona

1. User clickea "Continuar con Google" en `/auth/login`
2. Redirect a Google OAuth con `hd=ALLOWED_EMAIL_DOMAIN` (forza dominio)
3. Callback en `/auth/callback` exchange code → session + persiste refresh token en `user_metadata`
4. Crons usan ese refresh token para sync de Gmail sin sesion activa
5. Token refresh automatico en `lib/google/tokens.ts`

---

## Bot WhatsApp

El bot vive en otro repo (lo comparte Santiago aparte). Esta app se conecta via:

- **Frontend**: `lib/bot-api.ts` → llama a `NEXT_PUBLIC_BOT_API_URL`
- **Proxy**: `POST /api/bot-proxy` con body `{ path, ...args }` reenvia al bot
- **Webhook entrante**: el bot crea leads via `POST /api/public/lead` con API key SHA256

**Pendiente de Santiago:**
- Repo del bot WhatsApp + script de enrichment ($1/lead)
- URL real del bot para conectar
- Setup de Evolution API (probablemente Docker en Railway)

---

## Cron jobs

### Como estan hoy (Vercel)

```json
// vercel.json
{
  "crons": [
    { "path": "/api/cron/sync-emails", "schedule": "*/10 * * * *" },
    { "path": "/api/cron/detect-demo-bookings", "schedule": "*/15 * * * *" },
    { "path": "/api/cron/auto-followup-tasks", "schedule": "*/30 * * * *" }
  ]
}
```

Cada ruta valida header `x-vercel-cron-secret` contra `CRON_SECRET`.

### En Netlify

Vercel Crons NO funciona en Netlify. Tres opciones:

**Opcion A — Netlify Scheduled Functions** (preferida)

Crear wrappers en `netlify/functions/` que llamen a las rutas API:

```typescript
// netlify/functions/cron-sync-emails.ts
import { schedule } from "@netlify/functions";

export const handler = schedule("*/10 * * * *", async () => {
  const res = await fetch(`${process.env.URL}/api/cron/sync-emails`, {
    headers: { "x-cron-secret": process.env.CRON_SECRET! }
  });
  return { statusCode: res.status, body: await res.text() };
});
```

Y ajustar las rutas en `src/app/api/cron/*` para validar `x-cron-secret` en vez de `x-vercel-cron-secret`.

**Opcion B — Cron externo (EasyCron, cron-job.org)**

Webhook GET a `https://<tu-app>/api/cron/...` con header secreto. Mas simple pero depende de un tercero.

**Opcion C — Mover crons a Railway**

Si Railway termina hosteando algo, ahi corre cron nativo. Ver seccion Railway.

### En Railway

Railway tiene cron como servicio independiente. Setup:

1. Railway → New Service → Cron
2. Schedule: `*/10 * * * *`
3. Command: `curl -H "x-cron-secret: $CRON_SECRET" https://<tu-app>/api/cron/sync-emails`

---

## Deploy en Netlify

### Precondiciones

- Cuenta Netlify Pro (Andres tiene una de un año)
- Plan Pro recomendado por:
  - `maxDuration` hasta 900s (free son 26s, el endpoint `/api/ceo` necesita 300s)
  - Background functions
  - Image CDN included

### Pasos

```bash
# 1. Instalar Netlify CLI (opcional, ayuda a debug)
npm i -g netlify-cli

# 2. Build local de prueba
npm run build

# 3. Crear netlify.toml en la raiz (NUEVO archivo a commitear en rama genio)
```

`netlify.toml` propuesto:

```toml
[build]
  command = "npm run build"
  publish = ".next"

[[plugins]]
  package = "@netlify/plugin-nextjs"

[functions]
  node_bundler = "esbuild"

# Headers de seguridad
[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"
```

### Deploy

```bash
# Conectar repo a Netlify (UI)
# O via CLI:
netlify init
netlify deploy --prod
```

### Env vars en Netlify

Site settings → Environment variables → Add. Todas las que estan en `.env.local`. Ojo de marcar las `NEXT_PUBLIC_*` como expuestas al cliente.

### Crons en Netlify

Ver [Cron jobs → Opcion A](#en-netlify). Crear `netlify/functions/cron-*.ts` para cada uno.

### Post-deploy

1. Actualizar redirect URIs en Google OAuth con la URL de Netlify
2. Actualizar `Site URL` y `Redirect URLs` en Supabase Auth settings
3. Validar que crons corran (ver logs en Netlify dashboard)

---

## Deploy en Railway (alternativa)

Andres ya usa Railway para gbrain. Tiene sentido si quiere centralizar.

### Por que Railway

- Cron nativo (mas simple que Netlify Scheduled Functions)
- Sin limite agresivo de execution time
- Stateful workers para el bot WhatsApp + Evolution API (Docker)
- Postgres add-on si quiere salir de Supabase a futuro (no recomendado por ahora, Supabase Auth + Storage + RLS es mucho)

### Setup minimo

```bash
# 1. Instalar CLI
npm i -g @railway/cli
railway login
railway init  # crear proyecto nuevo

# 2. Configurar build
# railway.json (opcional, autodetecta Next.js):
```

```json
{
  "build": { "builder": "NIXPACKS", "buildCommand": "npm run build" },
  "deploy": { "startCommand": "npm start", "restartPolicyType": "ON_FAILURE" }
}
```

```bash
# 3. Variables de entorno
railway variables set NEXT_PUBLIC_SUPABASE_URL=...
# (todas)

# 4. Deploy
railway up
```

### Crons en Railway

New Service → Cron job. Uno por cada schedule. Comando:

```bash
curl -H "x-cron-secret: $CRON_SECRET" https://<tu-railway-domain>/api/cron/sync-emails
```

### Costos estimados (Railway)

- Plan Hobby: $5/mes incluye $5 de uso
- Next.js + 3 cron services + bot Evolution API: estimado ~$15-30/mes segun trafico

---

## Workflow de la rama genio

- `main` es de Santiago. No tocar sin PR review.
- `genio` es donde rompo cosas. Commits frecuentes, mensajes en español, conventional commits (`feat:`, `fix:`, `docs:`, `chore:`).
- Feature branches desde `genio` cuando algo se vuelva grande (`genio/feature-x`).
- PR a `main` solo cuando algo este probado en mis casos de uso (marca personal Andres + sex shop hermana de Santi + Verify) y Santiago lo apruebe.
- Si rompo algo en `genio`, no afecta a Santiago hasta que mergee.

---

## Que NO va aca

- Credenciales en commits. `.env.local` esta en `.gitignore`, mantenerlo asi.
- Datos reales de clientes ni leads en fixtures.
- Logica de negocio especifica de un cliente unico hardcodeada (debe ser configurable via DB o env).
- Codigo experimental que rompa el bot WhatsApp en produccion (probar local primero).
- Secrets de Robot.com / Nickelytics / Kiwibots — este repo es publico-ish.

---

## Roadmap rama genio

### Capa growth (lo mio)

- LinkedIn Insight Tag + audiencias para remarketing geolocalizado por ubicacion fisica de empresa target
- Pixel Meta + Google Ads conversion tracking en `/api/public/lead`
- Hidratacion de datos: enriquecer leads con dominio → datos de empresa via Clearbit/Apollo (alternativa al script de Santi)
- Landing pages con descargables que bajen CAC

### Memoria long-term para agentes (estilo gbrain)

- Modulo `embeddings/` que tome notas markdown del usuario y las suba a tabla Postgres con `pgvector`
- Hook en `/api/ceo` para que el agente consulte memoria por cuenta antes de generar reporte
- Estimado de costos: ~$1.50 USD en embeddings para 6 meses de data por cliente

### Capa skills tipo Claude Code

- Tabla `skills` + UI en `/admin/skills` para crear/editar skills custom
- Cada skill = prompt + tools + trigger
- Sub-skills agenticos invocables desde el CEO agent o desde el bot WhatsApp

### Mejoras al bot WhatsApp

- Cadenas de nutricion post no-show
- Email transaccional via Resend (decision pendiente vs Brevo)
- Templates de mensaje dinamicos por DISC del lead

### Modulo CTR Optimization

- Conectar a stack SEO programatico de Andres (eventos-ia, lideres-tech)
- Auto-ejecutar prompts en Claude Code via API y medir delta a 15 dias

---

## Estado al 2026-04-18

- Rama `genio` creada y pusheada.
- README escrito (este archivo) con setup local + deploy a Netlify + alternativa Railway.
- **Pendiente de Santiago:**
  - Acceso al proyecto Supabase (env vars)
  - Repo del bot WhatsApp + script de enrichment ($1/lead)
  - Decision proveedor de email transaccional (Brevo vs Resend)
- **Pendiente de Andres:**
  - Crear proyecto Netlify y settear env vars
  - Crear proyecto Google Cloud para OAuth (o reusar uno existente)
  - Aplicar migraciones a un Supabase nuevo (sandbox propio antes de tocar el de Santi)
  - Definir dominio: `crm.andresospina.co` o `genio.reveops.com`
  - Crear `netlify.toml` y `netlify/functions/cron-*.ts` cuando este listo el deploy

---

**Maintainer de esta rama:** Andres Ospina · andresospina.co · @MalditoGenio
**Repo principal:** Santiago Salcedo Forero
**Ultima actualizacion:** 2026-04-18
