import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";

export default function Shell({ children, footer = true }: { children: React.ReactNode; footer?: boolean }) {
  return (
    <>
      <div className="lift">
        <SiteHeader />
        <main>{children}</main>
      </div>
      {footer && <SiteFooter />}
    </>
  );
}
