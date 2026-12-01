/**
 * <Button>: the one button used everywhere.
 *
 * Why one shared component: every button gets the same press animation, focus ring and (from
 * phase R2) the same click sound in one place, instead of each page doing its own thing.
 * Variants: "primary" (the floodlight-yellow call to action), "secondary", "ghost", "danger".
 */
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

export function Button({
  variant = "secondary",
  icon,
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; icon?: ReactNode }) {
  return (
    // type="button" by default so a button inside a form never submits it by accident.
    <button
      type="button"
      {...rest}
      className={`ui-btn ui-btn--${variant}${className ? ` ${className}` : ""}`}
    >
      {/* Optional icon before the label (hidden from screen readers; the label says it all). */}
      {icon && (
        <span className="ui-btn__icon" aria-hidden="true">
          {icon}
        </span>
      )}
      {children}
    </button>
  );
}
