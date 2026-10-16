import React, { HTMLAttributes } from "react";
import { classNames } from "../lib/utils";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: "success" | "warning" | "info";
}

export const Badge: React.FC<BadgeProps> = ({
  variant = "info",
  className,
  children,
  ...props
}) => {
  return (
    <span className={classNames("badge", `badge-${variant}`, className)} {...props}>
      {children}
    </span>
  );
};
