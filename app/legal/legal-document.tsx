import Link from "next/link";
import "./legal.css";

export function LegalDocument({ title, children }: { title: string; children: React.ReactNode }) {
  return <main className="legal-page"><header className="legal-header"><Link href="/auth" className="legal-brand"><img src="/finanza-isotipo.png" width={36} height={36} alt="" /> FINANZA</Link><Link href="/auth">Volver al acceso</Link></header><article className="legal-content"><p className="legal-label">INFORMACIÓN LEGAL · FINANZA</p><h1>{title}</h1><p className="legal-notice">Borrador para revisión. FINANZA se encuentra en desarrollo y este documento aún no constituye la política definitiva para usuarios finales.</p>{children}<nav className="legal-links" aria-label="Documentos legales"><Link href="/privacidad">Privacidad</Link><Link href="/terminos">Condiciones de uso</Link><a href="mailto:andrexpublicidad1@gmail.com">Contactar a Andrex</a></nav></article></main>;
}
