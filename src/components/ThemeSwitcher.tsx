import React, { useEffect, useRef, useState } from "react";

export type Theme = "dark" | "light" | "cyberpunk" | "synthwave" | "forest";

interface ThemeOption {
  id: Theme;
  label: string;
  icon: string;
}

const STANDARD_THEMES: ThemeOption[] = [
  { id: "dark", label: "Dark", icon: "🌙" },
  { id: "light", label: "Light", icon: "☀️" },
];

const OTHER_THEMES: ThemeOption[] = [
  { id: "cyberpunk", label: "Cyberpunk", icon: "⚡" },
  { id: "synthwave", label: "Synthwave", icon: "🌆" },
  { id: "forest", label: "Forest", icon: "🌲" },
];

const ALL_THEMES = [...STANDARD_THEMES, ...OTHER_THEMES];
const THEME_STORAGE_KEY = "vismrit_theme";

export const ThemeSwitcher: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmenuOpen, setIsSubmenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const submenuTimeoutRef = useRef<number | null>(null);

  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY) as Theme;
      if (saved && ALL_THEMES.some((t) => t.id === saved)) {
        return saved;
      }
    } catch {
      // Ignore localStorage error
    }
    return "dark";
  });

  const currentTheme =
    ALL_THEMES.find((t) => t.id === theme) || STANDARD_THEMES[0];

  const isCurrentInOther = OTHER_THEMES.some((t) => t.id === theme);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore localStorage error
    }
  }, [theme]);

  // Click outside & Escape key listeners
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setIsSubmenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        setIsSubmenuOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const selectTheme = (newTheme: Theme) => {
    setTheme(newTheme);
    setIsOpen(false);
    setIsSubmenuOpen(false);
  };

  const handleSubmenuEnter = () => {
    if (submenuTimeoutRef.current) {
      window.clearTimeout(submenuTimeoutRef.current);
      submenuTimeoutRef.current = null;
    }
    setIsSubmenuOpen(true);
  };

  const handleSubmenuLeave = () => {
    submenuTimeoutRef.current = window.setTimeout(() => {
      setIsSubmenuOpen(false);
    }, 150);
  };

  return (
    <div
      ref={dropdownRef}
      style={{
        position: "relative",
        display: "inline-block",
      }}
    >
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          if (isOpen) setIsSubmenuOpen(false);
        }}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-label="Change Theme"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.45rem",
          backgroundColor: isOpen
            ? "rgba(255, 255, 255, 0.12)"
            : "rgba(255, 255, 255, 0.06)",
          color: "var(--text-primary)",
          border: "1px solid var(--border-color)",
          borderRadius: "var(--radius-sm)",
          padding: "0.4rem 0.75rem",
          fontSize: "0.85rem",
          fontWeight: 600,
          cursor: "pointer",
          outline: "none",
          transition: "all 0.2s ease",
          boxShadow: isOpen ? "0 0 10px var(--border-glow)" : "none",
        }}
      >
        <span>{currentTheme.icon}</span>
        <span>{currentTheme.label}</span>
        <span
          style={{
            fontSize: "0.65rem",
            opacity: 0.7,
            marginLeft: "0.15rem",
            transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
            transition: "transform 0.2s ease",
          }}
        >
          ▼
        </span>
      </button>

      {/* Main Dropdown Menu */}
      {isOpen && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 6px)",
            right: 0,
            width: "185px",
            backgroundColor: "var(--bg-secondary)",
            border: "1px solid var(--border-color)",
            borderRadius: "var(--radius-md)",
            boxShadow: "var(--shadow-lg), 0 0 20px rgba(0, 0, 0, 0.4)",
            padding: "0.4rem",
            zIndex: 100,
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            animation: "modalFadeIn 0.15s ease-out",
          }}
        >
          {/* Light & Dark Options */}
          {STANDARD_THEMES.map((t) => {
            const isSelected = t.id === theme;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => selectTheme(t.id)}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "0.45rem 0.65rem",
                  border: "none",
                  borderRadius: "var(--radius-sm)",
                  backgroundColor: isSelected
                    ? "rgba(59, 130, 246, 0.15)"
                    : "transparent",
                  color: isSelected
                    ? "var(--accent-primary)"
                    : "var(--text-primary)",
                  fontWeight: isSelected ? 700 : 500,
                  fontSize: "0.85rem",
                  cursor: "pointer",
                  textAlign: "left",
                  transition: "background-color 0.15s ease",
                }}
                onMouseEnter={(e) => {
                  if (!isSelected) {
                    e.currentTarget.style.backgroundColor =
                      "rgba(255, 255, 255, 0.06)";
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) {
                    e.currentTarget.style.backgroundColor = "transparent";
                  }
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <span>{t.icon}</span>
                  <span>{t.label}</span>
                </span>
                {isSelected && <span style={{ fontSize: "0.8rem" }}>✓</span>}
              </button>
            );
          })}

          {/* Divider */}
          <div
            style={{
              height: "1px",
              backgroundColor: "var(--border-color)",
              margin: "0.35rem 0.25rem",
            }}
          />

          {/* Other Themes Item with Hover Flyout Submenu */}
          <div
            style={{ position: "relative" }}
            onMouseEnter={handleSubmenuEnter}
            onMouseLeave={handleSubmenuLeave}
          >
            <button
              type="button"
              onClick={() => setIsSubmenuOpen(!isSubmenuOpen)}
              style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0.45rem 0.65rem",
                border: "none",
                borderRadius: "var(--radius-sm)",
                backgroundColor:
                  isSubmenuOpen || isCurrentInOther
                    ? "rgba(255, 255, 255, 0.08)"
                    : "transparent",
                color: isCurrentInOther
                  ? "var(--accent-primary)"
                  : "var(--text-primary)",
                fontWeight: isCurrentInOther ? 700 : 500,
                fontSize: "0.85rem",
                cursor: "pointer",
                textAlign: "left",
                transition: "all 0.15s ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor =
                  "rgba(255, 255, 255, 0.1)";
              }}
              onMouseLeave={(e) => {
                if (!isSubmenuOpen && !isCurrentInOther) {
                  e.currentTarget.style.backgroundColor = "transparent";
                }
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <span>🎨</span>
                <span>Other Themes</span>
              </span>
              <span
                style={{
                  fontSize: "0.75rem",
                  opacity: 0.8,
                  transform: isSubmenuOpen ? "translateX(-2px)" : "none",
                  transition: "transform 0.15s ease",
                }}
              >
                ◀
              </span>
            </button>

            {/* Flyout Submenu (opens to the left side) */}
            {isSubmenuOpen && (
              <div
                style={{
                  position: "absolute",
                  top: "-4px",
                  right: "calc(100% + 6px)",
                  width: "180px",
                  maxHeight: "320px",
                  overflowY: "auto",
                  backgroundColor: "var(--bg-secondary)",
                  border: "1px solid var(--border-color)",
                  borderRadius: "var(--radius-md)",
                  boxShadow: "var(--shadow-lg), 0 0 20px rgba(0, 0, 0, 0.4)",
                  padding: "0.4rem",
                  zIndex: 110,
                  backdropFilter: "blur(12px)",
                  WebkitBackdropFilter: "blur(12px)",
                  animation: "modalFadeIn 0.15s ease-out",
                }}
              >
                <div
                  style={{
                    padding: "0.25rem 0.5rem 0.2rem",
                    fontSize: "0.68rem",
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color: "var(--text-muted)",
                    textTransform: "uppercase",
                  }}
                >
                  Custom Palettes
                </div>

                {OTHER_THEMES.map((t) => {
                  const isSelected = t.id === theme;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => selectTheme(t.id)}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "0.45rem 0.65rem",
                        border: "none",
                        borderRadius: "var(--radius-sm)",
                        backgroundColor: isSelected
                          ? "rgba(59, 130, 246, 0.15)"
                          : "transparent",
                        color: isSelected
                          ? "var(--accent-primary)"
                          : "var(--text-primary)",
                        fontWeight: isSelected ? 700 : 500,
                        fontSize: "0.85rem",
                        cursor: "pointer",
                        textAlign: "left",
                        transition: "background-color 0.15s ease",
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.backgroundColor =
                            "rgba(255, 255, 255, 0.06)";
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.backgroundColor = "transparent";
                        }
                      }}
                    >
                      <span
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "0.5rem",
                        }}
                      >
                        <span>{t.icon}</span>
                        <span>{t.label}</span>
                      </span>
                      {isSelected && (
                        <span style={{ fontSize: "0.8rem" }}>✓</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
