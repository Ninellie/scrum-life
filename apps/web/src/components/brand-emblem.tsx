import { Link } from "react-router"

import { cn } from "@/lib/utils"

export function BrandEmblem({
  to,
  className,
  imgClassName,
}: {
  to?: string
  className?: string
  imgClassName?: string
}) {
  const classes = cn(
    "brand-emblem group relative flex items-center justify-center rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/30",
    className
  )

  const images = (
    <>
      <img
        src="/emblem.svg"
        alt=""
        aria-hidden
        className={cn(
          "brand-emblem-aura pointer-events-none absolute size-12 md:size-14",
          imgClassName
        )}
      />
      <img
        src="/emblem.svg"
        alt=""
        className={cn("relative z-10 size-12 md:size-14", imgClassName)}
      />
    </>
  )

  if (to) {
    return (
      <Link to={to} aria-label="Scrum Life" className={classes}>
        {images}
      </Link>
    )
  }

  return <span className={classes}>{images}</span>
}
