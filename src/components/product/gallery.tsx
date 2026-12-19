"use client";
import { useState } from "react";

export function Gallery({ images, alt }: { images: string[]; alt: string }) {
  const [i, setI] = useState(0);
  return (
    <div className="flex flex-col gap-3 lg:flex-row-reverse">
      <div className="relative aspect-square flex-1 overflow-hidden rounded-[16px] bg-well">
        {images.map((src, n) => (
          <img key={src} src={src} alt={n === 0 ? alt : `${alt} – view ${n + 1}`} width={800} height={800} fetchPriority={n === 0 ? "high" : "low"}
            className={`absolute inset-0 size-full object-contain p-8 transition duration-500 sm:p-12 ${n === i ? "opacity-100 scale-100" : "opacity-0 scale-95"}`} />
        ))}
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 lg:flex-col">
          {images.map((src, n) => (
            <button key={src} onClick={() => setI(n)} aria-label={`View image ${n + 1}`} className={`grid size-16 place-items-center rounded-[10px] bg-well ring-2 transition sm:size-20 ${n === i ? "ring-brand" : "ring-transparent hover:ring-line"}`}>
              <img src={src} alt="" className="size-12 object-contain sm:size-14" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
