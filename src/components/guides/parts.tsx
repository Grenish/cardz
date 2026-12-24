import Link from "next/link";
import { jsonLd, SITE_URL } from "@/lib/site";
import { GUIDE_INDEX } from "./data";
import s from "./guide.module.css";

export function Breadcrumbs({ current, path }: { current: string; path: string }) {
  const items = [
    { name: "Cardz", item: SITE_URL },
    ...(path === "/guides" ? [] : [{ name: "Guides", item: `${SITE_URL}/guides` }]),
    { name: current, item: `${SITE_URL}${path}` },
  ];
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@type": "BreadcrumbList",
          itemListElement: items.map((x, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: x.name,
            item: x.item,
          })),
        })}
      />
      <nav aria-label="Breadcrumb" className={s.crumbs}>
        <Link href="/">Cardz</Link>
        {path !== "/guides" && (
          <>
            <span className={s.sep} aria-hidden="true">/</span>
            <Link href="/guides">Guides</Link>
          </>
        )}
        <span className={s.sep} aria-hidden="true">/</span>
        <span aria-current="page">{current}</span>
      </nav>
    </>
  );
}

export function RelatedGuides({ paths }: { paths: string[] }) {
  const items = paths
    .map((p) => GUIDE_INDEX.find((g) => g.path === p))
    .filter((x): x is NonNullable<typeof x> => !!x);
  return (
    <section className={s.related} aria-labelledby="related-heading">
      <h2 id="related-heading" className={s.h2}>Related guides</h2>
      <div className={s.relatedList}>
        {items.map((g) => (
          <Link key={g.path} href={g.path} className={s.relatedItem}>
            <span className={s.relatedTitle}>{g.label}</span>
            <span className={s.relatedDesc}>{g.summary}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function StudioCta({ title, text, start }: { title: string; text: string; start?: string }) {
  return (
    <section className={s.cta} aria-labelledby="cta-heading">
      <div className={s.ctaInner}>
        <div className={s.ctaCopy}>
          <h2 id="cta-heading" className={s.ctaTitle}>{title}</h2>
          <p className={s.ctaText}>{text}</p>
        </div>
        <div className={s.actions}>
          <Link href={start ? `/make?start=${start}` : "/make"} className="btn">Open the studio</Link>
          <Link href="/" className="btn line">Browse the wall</Link>
        </div>
      </div>
    </section>
  );
}

export function QaList({ items }: { items: { q: string; a: React.ReactNode }[] }) {
  return (
    <div className={s.qa}>
      {items.map((item) => (
        <details key={item.q} className={s.qaItem}>
          <summary>{item.q}</summary>
          <div className={s.qaAnswer}>{item.a}</div>
        </details>
      ))}
    </div>
  );
}
