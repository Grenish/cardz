"use client";

import { useEffect, useRef } from "react";
import type { CardDesign } from "@/lib/card/design";
import { drawFlat } from "@/lib/card/flat";
import { prepare } from "@/lib/card/paint";

/**
 * A card face as a plain 2D canvas. Used for layout thumbnails, and in place of
 * the 3D card on machines without WebGL.
 */
export function FlatCard({ design, back = false, px, className }: { design: CardDesign; back?: boolean; px: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    prepare(design).then(() => {
      if (live && ref.current) drawFlat(ref.current, design, back, px);
    });
    return () => { live = false; };
  }, [design, back, px]);
  return <canvas ref={ref} className={className} aria-hidden="true" width={design.landscape ? 1586 : 1000} height={design.landscape ? 1000 : 1586} />;
}
