import Image from "next/image";

// Dos láminas de 4 × 3. La posición depende del identificador, no del orden filtrado.
export default function ProductImage({id,title}:{id:string;title:string}) {
  const index = Number(id.split("-")[1])-1;
  const pos = index % 12;
  return <div className="relative aspect-square w-full overflow-hidden bg-stone-100">
    <Image src={index<12?"/catalogo/regalos.png":"/catalogo/vestuario.png"}
      alt={"Ejemplo de estampado en "+title} width={1448} height={1086}
      sizes="1448px"
      className="absolute h-auto max-w-none"
      style={{width:"400%",left:-(pos%4)*100+"%",top:-Math.floor(pos/4)*100+"%"}}/>
  </div>;
}
