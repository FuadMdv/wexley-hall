import Image from "next/image";

type OfficePhotoProps = { src: string; alt?: string; width: number; height: number };

/** A photo that fills the place its card gives it. */
export const OfficePhoto = ({ src, alt = "", width, height }: OfficePhotoProps) => <Image className="office-photo" src={src} alt={alt} width={width} height={height} />;
