import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="foot">
      <div className="foot-top wrap">
        <p className="max-w-[24em] text-xl">Hiatus helps you find a question worth studying. The judgement stays yours.</p>
        <ul>
          <li><Link className="link" href="/lab">New scan</Link></li>
          <li><Link className="link" href="/gap-explorer?id=example">Example report</Link></li>
          <li><Link className="link" href="/pricing">Pricing</Link></li>
          <li><Link className="link" href="/blog">Notes</Link></li>
          <li><Link className="link" href="/settings">Settings</Link></li>
        </ul>
      </div>
      <div className="foot-word wrap" aria-hidden="true"><span>hi</span><span>atus</span></div>
    </footer>
  );
}
