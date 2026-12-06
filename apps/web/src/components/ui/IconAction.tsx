"use client";

import Link from "next/link";
import {
  CalendarPlus,
  Eye,
  Network,
  Pencil,
  Plus,
  Printer,
  Trophy,
  Upload,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Tooltip } from "./Tooltip";

const ICONS = {
  calendarPlus: CalendarPlus,
  eye: Eye,
  network: Network,
  pencil: Pencil,
  plus: Plus,
  printer: Printer,
  trophy: Trophy,
  upload: Upload,
  userPlus: UserPlus,
  users: Users,
} as const satisfies Record<string, LucideIcon>;

export type IconActionIcon = keyof typeof ICONS;

type Variant = "primary" | "secondary" | "danger" | "ghost";

const VARIANT_CLASS: Record<Variant, string> = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  danger: "btn-danger",
  ghost: "icon-btn-ghost",
};

type IconActionBase = {
  /** Full action name: used as tooltip and accessible name. */
  label: string;
  /** Short visible text for "label"/"responsive" modes (e.g. "New"); full label shows as tooltip. */
  shortLabel?: string;
  icon: IconActionIcon;
  variant?: Variant;
  /** Icon only (tooltip). "responsive" shows label from sm breakpoint up. */
  mode?: "icon" | "responsive" | "label";
  className?: string;
  disabled?: boolean;
};

type IconActionLink = IconActionBase & {
  href: string;
  onClick?: never;
  type?: never;
};

type IconActionButton = IconActionBase & {
  href?: never;
  onClick?: () => void;
  type?: "button" | "submit";
};

export type IconActionProps = IconActionLink | IconActionButton;

export function IconAction({
  label,
  shortLabel,
  icon,
  variant = "secondary",
  mode = "icon",
  className = "",
  disabled,
  ...rest
}: IconActionProps) {
  const Icon = ICONS[icon];
  const isIconOnly = mode === "icon";
  const showLabel = mode === "label";
  const responsiveLabel = mode === "responsive";
  const visibleLabel = shortLabel ?? label;
  // Tooltip whenever the visible text doesn't already say the full label.
  const needsTooltip = isIconOnly || visibleLabel !== label || responsiveLabel;

  const classes = [
    variant === "ghost" && isIconOnly ? "icon-btn-ghost" : VARIANT_CLASS[variant],
    isIconOnly && variant !== "ghost" ? "icon-btn icon-btn-sm" : "",
    isIconOnly && variant === "ghost" ? "icon-btn" : "",
    showLabel || responsiveLabel ? "gap-2" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      {showLabel && <span>{visibleLabel}</span>}
      {responsiveLabel && <span className="hidden sm:inline">{visibleLabel}</span>}
    </>
  );

  const ariaLabel = isIconOnly || visibleLabel !== label ? label : undefined;

  const control =
    "href" in rest && rest.href ? (
      <Link href={rest.href} className={classes} aria-label={ariaLabel}>
        {content}
      </Link>
    ) : (
      <button
        type={rest.type ?? "button"}
        onClick={rest.onClick}
        disabled={disabled}
        className={classes}
        aria-label={ariaLabel}
      >
        {content}
      </button>
    );

  if (needsTooltip) {
    return <Tooltip label={label}>{control}</Tooltip>;
  }

  return control;
}
