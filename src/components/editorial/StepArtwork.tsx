import { FiCheck, FiStar, FiUser } from "react-icons/fi";

/** Conceptual illustrations of the workflow, never generated-result samples. */
export function StepArtwork({ step }: { step: number }) {
  return (
    <div
      className={`step-illustration step-illustration-${step}`}
      aria-hidden="true"
    >
      {step === 1 ? (
        <div className="illustration-portrait">
          <span className="viewfinder-corner" />
          <FiUser />
          <span className="portrait-line" />
          <span className="portrait-line short" />
        </div>
      ) : step === 2 ? (
        <div className="illustration-palette">
          <div className="illustration-swatches">
            <span />
            <span />
            <span />
            <span />
          </div>
          <div className="illustration-range">
            <span />
          </div>
          <FiStar />
        </div>
      ) : (
        <div className="illustration-prints">
          <div className="illustration-print print-back">
            <FiUser />
          </div>
          <div className="illustration-print print-front">
            <FiStar />
            <span />
          </div>
          <span className="illustration-saved">
            <FiCheck />
          </span>
        </div>
      )}
    </div>
  );
}
