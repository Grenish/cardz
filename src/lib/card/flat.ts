import { rng, seedOf, SHORT, type CardDesign } from "./design";
import { outlinePath } from "./outline";
import { BackPainter, FrontPainter, prepare } from "./paint";
import { inkFor, loudWall, paintBillboard, paintMural, paintName, type Area } from "./paint/wall";
import { shotsFor, titleOf } from "./shots";

/** One face of a card as a plain 2D drawing, cut to shape. Its fonts and pictures must already be loaded. */
export function drawFlat(el: HTMLCanvasElement, design: CardDesign, back: boolean, px: number) {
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
}

/** The link preview from a machine that can't draw in 3D: the card lying on a wall painted with what's on it. */
export async function flatPoster(design: CardDesign): Promise<string | null> {
  try {
    await prepare(design);
    const W = 1200, H = 630, wide = design.landscape, k = H / (wide ? 9.4 : 11.6), w = (wide ? 8.56 : 5.4) * k, h = (wide ? 5.4 : 8.56) * k;
    const area: Area = { l: -W / 2 / k, r: W / 2 / k, t: H / 2 / k, b: -H / 2 / k };
    const side = rng(seedOf(titleOf(design)))() < 0.62 ? 1 : -1, x = side * (W / 2 - w / 2 - 70), inner = (x - side * (w / 2 + 30)) / k, outer = -side * (W / 2 - 60) / k;
    const box: Area = { l: Math.min(inner, outer), r: Math.max(inner, outer), t: (H / 2 - 56) / k, b: (56 - H / 2) / k }, from = side > 0 ? "left" : "right", to = side > 0 ? "right" : "left";
    const loud = loudWall(design), shot = shotsFor(design)[0];
    const wall = shot === "billboard" ? paintBillboard(design, area, { ...area, [to === "right" ? "r" : "l"]: x / k }, loud, inkFor(design, loud), to)
      : design.back.items.some((i) => i.t !== "qr") ? paintMural(design, area, box)
        : paintName(design, area, box, design.backdrop, inkFor(design, design.backdrop), from);
    const out = document.createElement("canvas"), c = out.getContext("2d")!, face = document.createElement("canvas");
    out.width = W;
    out.height = H;
    c.drawImage(wall, 0, 0, W, H);
    drawFlat(face, design, false, 900);
    c.translate(W / 2 + x, H / 2);
    c.rotate(side * 0.07);
    // A wide soft shadow, and a tight one where the card nearly touches.
    for (const [blur, dx, dy, a] of [[60, -26, 34, 0.3], [14, -5, 7, 0.32]] as const) {
      c.shadowColor = `rgba(8,10,16,${a})`;
      c.shadowBlur = blur;
      c.shadowOffsetX = dx * side;
      c.shadowOffsetY = dy;
      c.drawImage(face, -w / 2, -h / 2, w, h);
    }
    return out.toDataURL("image/jpeg", 0.86);
  } catch { return null; } // A card without a preview is still a card.
}
