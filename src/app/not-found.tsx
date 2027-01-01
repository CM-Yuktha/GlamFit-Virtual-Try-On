import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container page-section">
      <div className="panel empty-state">
        <p className="muted mb-4">404 / A little off the runway</p>
        <h1 className="text-3xl">This page isn’t in the collection.</h1>
        <div className="button-row">
          <Link className="button button-primary" href="/">
            Back to home
          </Link>
          <Link className="button button-secondary" href="/select">
            Explore the studios
          </Link>
        </div>
      </div>
    </div>
  );
}
