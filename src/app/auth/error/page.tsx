import Link from 'next/link'
interface Props { searchParams: Promise<{ reason?: string }> }
const ERRORS: Record<string, { title: string; desc: string }> = {
  domain_not_allowed: { title: 'Acceso restringido', desc: 'Solo se permiten correos @verifty.com.' },
  no_code: { title: 'Error en la autenticación', desc: 'No se recibió el código de Google. Intenta de nuevo.' },
  default: { title: 'Error al iniciar sesión', desc: 'Ocurrió un problema. Contacta al administrador.' },
}
export default async function AuthErrorPage({ searchParams }: Props) {
  const params = await searchParams
  const e = ERRORS[params.reason ?? 'default'] ?? ERRORS.default
  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-50">
      <div className="w-full max-w-sm text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-red-100 mb-5">
          <svg className="w-7 h-7 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
          </svg>
   </div>
        <h1 className="text-xl font-semibold text-zinc-900 mb-2">{e.title}</h1>
        <p className="text-sm text-zinc-500 mb-8">{e.desc}</p>
        <Link href="/login" className="inline-flex items-center justify-center px-5 py-2.5 bg-black text-white text-sm font-medium rounded-xl hover:bg-zinc-800 transition-colors">
          Volver al login
        </Link>
      </div>
    </div>
  )
}
