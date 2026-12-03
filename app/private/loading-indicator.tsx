export function BrandedLoading() {
  return <div className="fin-lock-loading" role="status" aria-live="polite">
    <div className="fin-opening">
      <div className="fin-opening-mark" aria-hidden="true"><img src="/finanza-isotipo.png" width={48} height={48} alt=""/></div>
      <strong>FINANZA</strong>
      <span>Preparando tu espacio…</span>
      <div className="fin-opening-progress" aria-hidden="true"><i/></div>
    </div>
  </div>;
}
