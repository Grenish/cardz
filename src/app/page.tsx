import { Suspense } from "react";
import { Gallery, Lead } from "@/components/gallery";
import { Header } from "@/components/header";
import s from "@/components/gallery.module.css";
import { listWall } from "@/lib/server/cards";

export default function Home() {
  return (
    <Suspense fallback={<><Header /><main className={s.shell}><div className={s.shellLead}><Lead /></div></main></>}>
      <Cards />
    </Suspense>
  );
}

async function Cards() {
  const { cards, next } = await listWall();
  return <Gallery cards={cards} next={next} />;
}
