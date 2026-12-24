"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/** A link to a heavy page. It isn't fetched just for being on screen, only once someone reaches for it. */
export function SoonLink(props: ComponentProps<typeof Link>) {
  const [near, setNear] = useState(false), reach = () => setNear(true);
  return <Link {...props} prefetch={near ? null : false} onPointerEnter={reach} onFocus={reach} onTouchStart={reach} />;
}
