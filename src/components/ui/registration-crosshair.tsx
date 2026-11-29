import { cn } from "../../lib/utils"

interface RegistrationCrosshairProps {
  className?: string
}

/** Crisp 9x9 architectural `+` registration reticle for grid corners. */
export function RegistrationCrosshair({
  className,
}: RegistrationCrosshairProps) {
  return (
    <svg
      width="9"
      height="9"
      viewBox="0 0 9 9"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={cn(
        "pointer-events-none shrink-0 text-border-strong select-none",
        className
      )}
    >
      <path d="M4.5 0V9M0 4.5H9" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}
