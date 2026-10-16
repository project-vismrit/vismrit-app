import React, { HTMLAttributes } from "react";
import { classNames } from "../lib/utils";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  title?: string;
  subtitle?: string;
}

export const Card: React.FC<CardProps> = ({
  title,
  subtitle,
  children,
  className,
  ...props
}) => {
  return (
    <div className={classNames("card", className)} {...props}>
      {(title || subtitle) && (
        <div style={{ marginBottom: "1.25rem" }}>
          {title && (
            <h3 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "0.25rem" }}>
              {title}
            </h3>
          )}
          {subtitle && (
            <p style={{ color: "var(--text-secondary)", fontSize: "0.875rem" }}>
              {subtitle}
            </p>
          )}
        </div>
      )}
      {children}
    </div>
  );
};
