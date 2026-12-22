"use client";
import { Fragment, useEffect, useRef, type CSSProperties } from "react";

/** A heading whose words rise out of a mask when it scrolls into view. The text stays real text. */
export default function Words({ as: Tag = "h2", text, className }: {
  as?: "h1" | "h2"; text: string; className?: string;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      el.classList.add("is-in");
      observer.disconnect();
    }, { threshold: 0.2 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const words = text.split(" ");
  return (
    <Tag ref={ref} className={className}>
      {words.map((word, i) => (
        <Fragment key={i}>
          <span className="w"><span style={{ "--i": i } as CSSProperties}>{word}</span></span>
          {i < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </Tag>
  );
}
