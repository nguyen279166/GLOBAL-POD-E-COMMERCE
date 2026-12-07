import Image from "next/image";

export function ProductImage({ src, alt, className = "", sizes = "(max-width: 640px) 100vw, 33vw", priority = false }: { src: string; alt: string; className?: string; sizes?: string; priority?: boolean }) {
  return <div className={`relative aspect-square overflow-hidden bg-[#f3f2ee] ${className}`}>
    {src && <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-contain" />}
  </div>;
}
