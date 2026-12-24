import s from "./guide.module.css";

/** Crisp inline SVG schematic of ISO/IEC 7810 ID-1 (CR80) and Cardz's lanyard slot geometry. */
export function DimensionsDiagram() {
  return (
    <figure className={s.diagram}>
      <svg viewBox="0 0 720 320" role="img" aria-label="Technical diagram of an ISO 7810 ID-1 card (85.6 by 54 mm) showing corner radius 3.18 mm, 3 mm safe zone, and a 15 by 3.2 mm lanyard slot centred 6.2 mm from the top edge">
        <defs>
          <marker id="arr" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M1 1 L7 4 L1 7" fill="none" stroke="#15181c" strokeWidth="1.2" />
          </marker>
        </defs>

        {/* Left: Landscape CR80 / ID-1 card (scale ~4 px/mm: 85.6 -> 342, 54 -> 216) */}
        <g transform="translate(52, 54)">
          {/* Bleed outline (+2 mm = 8 px each side) */}
          <rect x="-8" y="-8" width="358" height="232" rx="18" fill="none" stroke="#545b64" strokeWidth="1" strokeDasharray="4 4" />
          {/* Trim card body */}
          <rect x="0" y="0" width="342" height="216" rx="12.7" fill="#ffffff" stroke="#15181c" strokeWidth="2" />
          {/* Safe zone (3 mm = 12 px inset) */}
          <rect x="12" y="12" width="318" height="192" rx="4" fill="none" stroke="#1f55ff" strokeWidth="1.2" strokeDasharray="5 4" />

          {/* Width dimension line (top) */}
          <line x1="0" y1="-26" x2="342" y2="-26" stroke="#15181c" strokeWidth="1.1" markerStart="url(#arr)" markerEnd="url(#arr)" />
          <line x1="0" y1="-34" x2="0" y2="-10" stroke="#15181c" strokeWidth="0.9" opacity="0.5" />
          <line x1="342" y1="-34" x2="342" y2="-10" stroke="#15181c" strokeWidth="0.9" opacity="0.5" />
          <text x="171" y="-33" textAnchor="middle" fontFamily="var(--font-martian), monospace" fontSize="11.5" fill="#15181c">85.6 mm (3.375 in)</text>

          {/* Height dimension line (left) */}
          <line x1="-24" y1="0" x2="-24" y2="216" stroke="#15181c" strokeWidth="1.1" markerStart="url(#arr)" markerEnd="url(#arr)" />
          <line x1="-32" y1="0" x2="-10" y2="0" stroke="#15181c" strokeWidth="0.9" opacity="0.5" />
          <line x1="-32" y1="216" x2="-10" y2="216" stroke="#15181c" strokeWidth="0.9" opacity="0.5" />
          <text x="-31" y="108" textAnchor="middle" fontFamily="var(--font-martian), monospace" fontSize="11.5" fill="#15181c" transform="rotate(-90 -31 108)">54.0 mm (2.125 in)</text>

          {/* Labels inside card */}
          <text x="171" y="96" textAnchor="middle" fontFamily="var(--font-mona), sans-serif" fontWeight="700" fontSize="15" fill="#15181c">ISO 7810 ID-1 / CR80</text>
          <text x="171" y="118" textAnchor="middle" fontFamily="var(--font-martian), monospace" fontSize="11" fill="#545b64">1011 × 638 px at 300 DPI</text>
          <text x="171" y="142" textAnchor="middle" fontFamily="var(--font-martian), monospace" fontSize="10.5" fill="#1f55ff">dashed blue: 3 mm safe zone</text>
          <text x="171" y="159" textAnchor="middle" fontFamily="var(--font-martian), monospace" fontSize="10.5" fill="#545b64">outer dashed: 2 mm bleed</text>

          {/* Corner radius annotation */}
          <path d="M329.3 216 L342 203.3" stroke="#15181c" strokeWidth="0.9" opacity="0.35" />
          <text x="334" y="238" textAnchor="end" fontFamily="var(--font-martian), monospace" fontSize="10.5" fill="#545b64">R 3.18 mm (standard PVC)</text>
        </g>

        {/* Right: Portrait card with Cardz slot punch (scale ~2.55 px/mm: 54 -> 138, 85.6 -> 218) */}
        <g transform="translate(490, 52)">
          <rect x="0" y="0" width="138" height="218" rx="10" fill="#ffffff" stroke="#15181c" strokeWidth="2" />
          {/* Slot: 15 x 3.2 mm -> 38.25 x 8.2 px, centred 6.2 mm (15.8 px) from top */}
          <rect x="49.9" y="11.7" width="38.2" height="8.2" rx="4.1" fill="#e3e6e9" stroke="#15181c" strokeWidth="1.4" />

          {/* Slot width callout */}
          <line x1="49.9" y1="-16" x2="88.1" y2="-16" stroke="#15181c" strokeWidth="1.1" markerStart="url(#arr)" markerEnd="url(#arr)" />
          <line x1="49.9" y1="-22" x2="49.9" y2="8" stroke="#15181c" strokeWidth="0.8" opacity="0.45" />
          <line x1="88.1" y1="-22" x2="88.1" y2="8" stroke="#15181c" strokeWidth="0.8" opacity="0.45" />
          <text x="69" y="-23" textAnchor="middle" fontFamily="var(--font-martian), monospace" fontSize="10.5" fill="#15181c">15 × 3.2 mm</text>

          {/* Slot from top edge */}
          <line x1="154" y1="0" x2="154" y2="15.8" stroke="#15181c" strokeWidth="1.1" />
          <line x1="142" y1="0" x2="160" y2="0" stroke="#15181c" strokeWidth="0.9" opacity="0.5" />
          <line x1="94" y1="15.8" x2="160" y2="15.8" stroke="#15181c" strokeWidth="0.9" opacity="0.5" />
          <text x="163" y="12" fontFamily="var(--font-martian), monospace" fontSize="10.5" fill="#15181c">6.2 mm</text>
          <text x="163" y="25" fontFamily="var(--font-mona), sans-serif" fontSize="10" fill="#545b64">to centre</text>

          {/* 1000 x 1586 coordinate note */}
          <text x="69" y="114" textAnchor="middle" fontFamily="var(--font-mona), sans-serif" fontWeight="700" fontSize="13" fill="#15181c">Portrait</text>
          <text x="69" y="133" textAnchor="middle" fontFamily="var(--font-martian), monospace" fontSize="10" fill="#545b64">1000 × 1586</text>
          <text x="69" y="148" textAnchor="middle" fontFamily="var(--font-martian), monospace" fontSize="10" fill="#545b64">Cardz units</text>

          {/* Bottom label */}
          <text x="69" y="240" textAnchor="middle" fontFamily="var(--font-martian), monospace" fontSize="10.5" fill="#545b64">54 × 85.6 mm</text>
        </g>
      </svg>
      <figcaption className={s.diagramCap}>Not to exact screen scale. Left: standard CR80 / ISO 7810 ID-1 print layout with bleed and safe zone. Right: Cardz&rsquo;s portrait lanyard slot punch (omitted when the lanyard is off).</figcaption>
    </figure>
  );
}

/** Side-view cross-section of a Cardz 3D-printed solid (STL / 3MF). */
export function PrintReliefDiagram() {
  return (
    <figure className={s.diagram}>
      <svg viewBox="0 0 720 226" role="img" aria-label="Cross-section of a Cardz 3D-printed card showing a 2 mm base body, raised lettering up to 1.1 mm above the surface, recessed marks down to 0.55 mm below the surface, and an optional flat back">
        <defs>
          <marker id="arr2" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
            <path d="M1 1 L7 4 L1 7" fill="none" stroke="#15181c" strokeWidth="1.2" />
          </marker>
        </defs>

        {/* Print bed line */}
        <line x1="60" y1="168" x2="660" y2="168" stroke="#545b64" strokeWidth="1.5" strokeDasharray="6 4" />
        <text x="60" y="192" fontFamily="var(--font-martian), monospace" fontSize="10.5" fill="#545b64">Flat back on print bed (no supports)</text>
        <text x="660" y="192" textAnchor="end" fontFamily="var(--font-mona), sans-serif" fontSize="11.5" fill="#545b64">Or choose Both sides raised for resin / print services</text>

        {/* Card cross-section path: 2 mm body = 56 px tall (from y=112 to y=168) */}
        <path
          d="M90 168 L90 112 L150 112 L150 84 L198 84 L198 112 L264 112 L264 127 L322 127 L322 112 L396 112 L396 90 L488 90 L488 112 L528 112 L528 168 L560 168 L560 112 L630 112 L630 168 Z"
          fill="#d7dce2"
          stroke="#15181c"
          strokeWidth="2"
          strokeLinejoin="miter"
        />

        {/* Body height dimension */}
        <line x1="72" y1="112" x2="72" y2="168" stroke="#15181c" strokeWidth="1.1" markerStart="url(#arr2)" markerEnd="url(#arr2)" />
        <text x="64" y="144" textAnchor="end" fontFamily="var(--font-martian), monospace" fontSize="11" fill="#15181c">2.0 mm</text>

        {/* Raised max callout */}
        <line x1="174" y1="74" x2="174" y2="84" stroke="#1f55ff" strokeWidth="1.2" />
        <text x="174" y="52" textAnchor="middle" fontFamily="var(--font-mona), sans-serif" fontWeight="650" fontSize="12" fill="#15181c">Raised ink / sticker</text>
        <text x="174" y="67" textAnchor="middle" fontFamily="var(--font-martian), monospace" fontSize="10.5" fill="#1f55ff">up to +1.10 mm</text>

        {/* Sunk max callout */}
        <line x1="293" y1="74" x2="293" y2="127" stroke="#545b64" strokeWidth="1.1" strokeDasharray="2 2" />
        <text x="315" y="52" textAnchor="middle" fontFamily="var(--font-mona), sans-serif" fontWeight="650" fontSize="12" fill="#15181c">Pressed / engraved</text>
        <text x="315" y="67" textAnchor="middle" fontFamily="var(--font-martian), monospace" fontSize="10.5" fill="#545b64">down to −0.55 mm</text>

        {/* Colour swap line */}
        <line x1="82" y1="108" x2="646" y2="108" stroke="#b3261e" strokeWidth="1.1" strokeDasharray="3 3" />
        <text x="646" y="102" textAnchor="end" fontFamily="var(--font-martian), monospace" fontSize="10.5" fill="#b3261e">Filament swap here</text>

        {/* Lanyard slot callout */}
        <line x1="544" y1="86" x2="544" y2="112" stroke="#545b64" strokeWidth="1.1" />
        <text x="544" y="66" textAnchor="middle" fontFamily="var(--font-mona), sans-serif" fontWeight="650" fontSize="12" fill="#15181c">Slot</text>
        <text x="544" y="80" textAnchor="middle" fontFamily="var(--font-martian), monospace" fontSize="10" fill="#545b64">15×3.2 mm</text>
      </svg>
      <figcaption className={s.diagramCap}>Side profile of an exported STL or 3MF card. Higher contrast against the stock raises further; pressed and engraved marks sink into the 2 mm base.</figcaption>
    </figure>
  );
}
