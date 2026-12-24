import Link from "next/link";
import s from "./header.module.css";

export function Header({ children }: { children?: React.ReactNode }) {
  return (
    <header className={s.bar}>
      <Link href="/" className={s.mark}>Cardz</Link>
      <div className={s.mid}>{children}</div>
      <nav className={s.nav} aria-label="Main">
        <Link href="/mine" className={s.link}>My cards</Link>
        <Link href="/make" className={`btn ${s.make}`}>Make a card</Link>
      </nav>
    </header>
  );
}
