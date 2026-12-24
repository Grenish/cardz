"use client";

import { useEffect, useRef } from "react";
import { SHORT, type CardDesign } from "@/lib/card/design";
import { outlinePath } from "@/lib/card/outline";
import { BackPainter, FrontPainter, prepare } from "@/lib/card/paint";

/**
 * A card face as a plain 2D canvas. Used for layout thumbnails, and in place of
 * the 3D card on machines without WebGL.
 */
export function FlatCard({ design, back = false, px, className }: { design: CardDesign; back?: boolean; px: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    prepare(design).then(() => {
      const el = ref.current;
      if (!live || !el) return;
      const p = back ? new BackPainter(design, px) : new FrontPainter(design, px);
      p.paint(design);
      const src = p.press.color.canvas;
      el.width = src.width;
      el.height = src.height;
      const c = el.getContext("2d")!;
      // Acrylic leaves its plate clear; stand in a tint of the stock.
      if (design.finish === "acrylic") {
        c.globalAlpha = 0.45;
        c.fillStyle = design.stock;
        c.fillRect(0, 0, el.width, el.height);
        c.globalAlpha = 1;
      }
      c.drawImage(src, 0, 0);
      c.globalCompositeOperation = "destination-in";
      c.fill(new Path2D(outlinePath(el.width, el.height, design.shape, design.corner, (p.press.k * SHORT) / 5.4, 0, back)));
      p.press.dispose();
    });
    return () => { live = false; };
  }, [design, back, px]);
  return <canvas ref={ref} className={className} aria-hidden="true" width={design.landscape ? 1586 : 1000} height={design.landscape ? 1000 : 1586} />;
}
