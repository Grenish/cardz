import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/header";
import s from "@/components/gallery.module.css";

export const metadata: Metadata = { title: "No card here" };

export default function NotFound() {
  return (
    <>
      <Header />
      <main className={s.empty}>
        <h1 className={s.emptyTitle}>There&rsquo;s no card here</h1>
        <p className={s.text}>It may have been taken down, or the link is missing a character.</p>
        <Link href="/" className="btn">Go to the wall</Link>
      </main>
    </>
  );
}
