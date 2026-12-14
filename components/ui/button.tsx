import { Slot } from "@radix-ui/react-slot";
import { type ComponentProps } from "react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
export function Button({
  asChild = false,
  variant = "default",
  className,
  ...props
}: ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: "default" | "outline" | "ghost";
}) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      className={twMerge(clsx("button", variant, className))}
      {...props}
    />
  );
}
