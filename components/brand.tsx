import Image from "next/image";

export function BrandMark({
  size = 24,
  className = "cumin-mark",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <Image
      className={className}
      src="/brand-mark.png"
      alt=""
      width={size}
      height={size}
      aria-hidden="true"
    />
  );
}

export function Brand() {
  return (
    <div className="brand">
      <span className="brand-icon">
        <BrandMark size={28} />
      </span>
      <span className="brand-name">JEERA</span>
    </div>
  );
}
