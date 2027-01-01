import Image from "next/image";

export function StudioPhoto({
  source,
  onChange,
}: {
  source: string;
  onChange?: () => void;
}) {
  return (
    <div className="studio-photo-column">
      <div className="photo-frame">
        <Image
          src={source}
          alt="Your photo, ready to style"
          fill
          sizes="(max-width: 900px) 90vw, 620px"
          unoptimized
        />
      </div>
      <div className="photo-caption">
        <span>Your original photo</span>
        {onChange ? (
          <button type="button" className="text-link" onClick={onChange}>
            Change photo
          </button>
        ) : (
          <span className="technical">YOUR PHOTO / YOUR LOOK</span>
        )}
      </div>
    </div>
  );
}
