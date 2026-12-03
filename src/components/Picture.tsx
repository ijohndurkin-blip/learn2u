export function Picture({ src, alt }: { src: string; alt: string }) {
  return (
    <figure className="picture">
      <img src={src} alt={alt} draggable={false} />
    </figure>
  );
}
