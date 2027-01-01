import Link from "next/link";
import { FiArrowUpRight } from "react-icons/fi";
import { Brand } from "./Brand";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-invitation">
          <div>
            <p className="eyebrow">A little experimentation. A lot of you.</p>
            <p className="footer-headline">
              Make room for <em>possibility.</em>
            </p>
          </div>
          <Link href="/select" className="footer-cta">
            Open a studio <FiArrowUpRight aria-hidden="true" />
          </Link>
        </div>
        <div className="footer-inner">
          <Brand />
          <p>Your personal virtual styling studio.</p>
          <Link href="/#how-it-works">How it works</Link>
          <span className="technical">GLAMFIT / THE STYLE EXPERIMENT</span>
        </div>
      </div>
    </footer>
  );
}
