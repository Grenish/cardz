import Link from "next/link";
import s from "./header.module.css";
import { SoonLink } from "./soon-link";

export function Header({ children }: { children?: React.ReactNode }) {
  return (
    <header className={s.bar}>
      <Link href="/" className={s.mark}>Cardz</Link>
      <div className={s.mid}>{children}</div>
      <nav className={s.nav} aria-label="Main">
        <Link prefetch={false} href="/guides" className={s.link}>Guides</Link>
        <SoonLink href="/mine" className={s.link}>My cards</SoonLink>
        <SoonLink href="/make" className={`btn ${s.make}`}>Make a card</SoonLink>
      </nav>
    </header>
  );
}
