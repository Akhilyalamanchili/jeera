"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";

type Props = Omit<
  ComponentProps<typeof Link>,
  "href" | "onMouseEnter" | "onFocus"
> & { href: string };

export function WorkspaceLink({ href, ...props }: Props) {
  const router = useRouter();
  const prefetch = () => {
    if (!props.prefetch && props["aria-current"] !== "page")
      router.prefetch(href, { kind: "full" });
  };

  return (
    <Link {...props} href={href} onMouseEnter={prefetch} onFocus={prefetch} />
  );
}
