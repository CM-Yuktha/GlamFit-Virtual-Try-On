export default function Loading() {
  return (
    <div className="container page-section">
      <div className="panel processing" role="status">
        <span className="spinner spinner-large" aria-hidden="true" />
        <p className="muted">Getting your space ready…</p>
      </div>
    </div>
  );
}
