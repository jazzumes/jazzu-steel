import Link from "next/link";

export default function Home() {
  return (
    <>
      <h1>Jazzu Steel — M1 build</h1>
      <p className="lede">Heat traceability vertical slice. Spectro / MTC / energy land in M2 / M3 / M4.</p>
      <div className="panel">
        <div className="panel-head"><h3>Quick links</h3></div>
        <ul style={{ lineHeight: 1.9 }}>
          <li><Link href="/heats">Heats list</Link> — all heats by plant + date</li>
          <li><Link href="/heats/HT-SRK-20260422-007">Reference heat HT-SRK-20260422-007</Link> — full genealogy</li>
          <li><Link href="/bundles/lookup">Bundle lookup</Link> — paste any BN-… to trace back</li>
        </ul>
      </div>
    </>
  );
}
