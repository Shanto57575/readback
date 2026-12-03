import * as React from "react"

import { cn } from "@/lib/utils"

// A styled native <select>: accessible and mobile-friendly with no extra JavaScript.
function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      data-slot="native-select"
      className={cn(
        "h-9 max-w-full min-w-0 rounded-md border border-input bg-white/[0.03] px-2.5 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30",
        className
      )}
      {...props}
    />
  )
}

export { NativeSelect }
