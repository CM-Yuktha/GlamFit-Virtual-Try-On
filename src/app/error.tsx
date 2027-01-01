"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="container page-section">
      <div className="panel empty-state">
        <h1 className="text-2xl">Let’s try that again.</h1>
        <p className="panel-copy">
          This page couldn’t load. Your saved looks are still in your account.
        </p>
        <div className="button-row">
          <button className="button button-primary" onClick={reset}>
            Try again
          </button>
          <Link href="/" className="button button-secondary">
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
