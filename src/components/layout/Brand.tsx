import Link from "next/link";
import { FiStar } from "react-icons/fi";

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="GlamFit home">
      <span className="brand-mark">
        <FiStar aria-hidden="true" />
      </span>
      <span>
        Glam<span>Fit</span>
      </span>
    </Link>
  );
}
