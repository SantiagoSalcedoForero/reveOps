# reveOps — rama `genio`

Esta es la rama de trabajo de Andres Ospina (@MalditoGenio) sobre el CRM que esta construyendo Santiago Salcedo Forero. La rama `main` queda intacta como base de Santiago, todo lo experimental vive aqui.

> Si llegaste a esta rama por error, devuelvete a `main`. Aqui hay codigo en proceso, capas growth, y experimentos con agentes que pueden romper el flujo principal del CRM.

## De que va esto

reveOps es el CRM custom que Santiago armo para reemplazar HubSpot ("la peor porqueria de CRM que existe en el planeta Tierra", segun el). En una semana levanto:

- Pipeline lead → cotizacion → cierre → documentacion
- Bot conversacional WhatsApp que califica, agenda y separa tickets por monto (>500k COP a humano, <500k a cierre automatico con comision 10%)
- Analitica con ciclo de venta real por etapa (ignora etapas saltadas, mide en dias reales)
- Proyeccion de ingresos por Q (cotizacion x conversion del Q anterior x fecha estimada de cierre)
- Modulo CTR Optimization que jala Google Search Console, genera prompts y mide impacto a 15 dias
- Enrichment de leads (email + telefono + DISC + icebreakers) por ~$1 USD por contacto
- Recordatorios automaticos 30 y 15 minutos antes de reunion via WhatsApp + email

Stack actual: Next.js + Supabase + Vercel serverless. Agentes desplegados en OpenAI con creditos free. Notificaciones email pendientes (evaluando Brevo o Resend, descartado SendGrid).

## Por que existe esta rama

Despues de una sesion donde Santiago me mostro el CRM de cabo a rabo y yo le mostre mi stack de Claude Code, gstack, gbrain, skills y agentes, decidimos juntar fuerzas. Yo entro como colaborador en su repo, en mi rama, a iterar sobre tres frentes:

1. **Capa growth encima del CRM**: pixeles, remarketing, hidratacion de datos, LinkedIn Insight Tag, remarketing geolocalizado por ubicacion fisica de empresa target, automatizaciones IA aplicadas a marketing.
2. **Memoria long-term para los agentes**: integracion estilo gbrain, donde markdowns/notas se suben a embeddings y los agentes de venta ganan contexto historico de cada cuenta. Estimado de Santiago: ~$1.50 USD en embeddings para 6 meses de data por cliente.
3. **Capa de skills tipo Claude Code dentro del CRM**: replicar el modelo de skills/sub-skills agenticos que ya uso fuera del CRM, traerlo adentro para que cada usuario pueda crear flujos custom sin tocar codigo.

La idea de fondo es probarlo con tres casos de uso al mismo tiempo: mi marca personal, el sex shop de la hermana de Santiago, y Verify (el SaaS de Santiago).

## Setup

```bash
# Clonar y pararse en la rama
git clone git@github.com:SantiagoSalcedoForero/reveOps.git
cd reveOps
git checkout genio

# Dependencias
npm install

# Env vars (pedirselas a Santiago por canal seguro, NO commitear)
cp .env.example .env.local

# Dev
npm run dev
```

Variables minimas que vas a necesitar (lista preliminar, confirmar con Santiago):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `OPENAI_API_KEY`
- Credenciales de WhatsApp Business / Evolution API (para bot)
- Credenciales del proveedor de email cuando se elija (Brevo/Resend)

## Workflow

- `main` es de Santiago. No tocar sin PR review.
- `genio` es donde rompo cosas. Commits frecuentes, mensajes descriptivos.
- Feature branches desde `genio` cuando algo se vuelva grande (`genio/feature-x`).
- PR a `main` solo cuando algo este probado en mis tres casos de uso y Santiago lo apruebe.

## Que NO va aca

- Credenciales en commits (usar `.env.local`, esta gitignored)
- Datos reales de clientes ni leads en fixtures
- Logica de negocio especifica de un cliente unico hardcodeada (debe ser configurable)
- Codigo experimental que rompa el bot WhatsApp en produccion (probar local primero)

## Estado al 2026-04-18

- Rama recien creada. Primer commit: este README.
- Pendiente recibir de Santiago: scripts del bot WhatsApp + script de enrichment ($1/lead).
- Pendiente recibir env vars y acceso al proyecto Supabase.
- Pendiente decidir proveedor de email transaccional.

## Contexto extendido

Conversacion completa en mis notas privadas (no publicas). Lo relevante esta arriba.

---

**Maintainer de esta rama:** Andres Ospina · andresospina.co · @MalditoGenio
**Repo principal:** Santiago Salcedo Forero
