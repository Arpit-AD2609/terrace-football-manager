/**
 * <Card>: a panel that groups related information, with an optional small heading and an
 * optional action on the right (e.g. "Full table").
 */
import type { CSSProperties, ReactNode } from "react";

export function Card({
  title,
  action,
  children,
  className,
  style,
  padded = true,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** Set to false when the card's content (e.g. an image) should reach the edges. */
  padded?: boolean;
}) {
  return (
    // A <section> with a heading is a landmark screen readers can jump to.
    <section
      className={`ui-card${padded ? "" : " ui-card--flush"}${className ? ` ${className}` : ""}`}
      style={style}
    >
      {/* Header row only when there's a title or an action. */}
      {(title || action) && (
        <div className="ui-card__head">
          {title && <h2 className="eyebrow">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
