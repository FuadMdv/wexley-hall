export default function photoLoader({ src, width }: { src: string; width: number }) {
  return `https://images.unsplash.com/${src}?auto=format&fit=crop&w=${width}&q=70`;
}
