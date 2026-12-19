import type { HTMLAttributes, ReactNode } from "react";

export interface SidebarPanelProps extends HTMLAttributes<HTMLElement> {
  title: string;
  id: string;
  collapsed: boolean;
  onToggle(): void;
  search?: ReactNode;
  actions?: ReactNode;
  variant?: "main" | "tool";
}
/** Shared controlled sidebar shell: content and an always reachable edge handle. */
export function SidebarPanel({
  title,
  id,
  collapsed,
  onToggle,
  search,
  actions,
  variant = "tool",
  children,
  className = "",
  ...props
}: SidebarPanelProps) {
  const handle = (
    <button
      type="button"
      className={variant === "main" ? "sidebar-toggle-pill" : "panel-sidebar__handle"}
      aria-label={`${collapsed ? "Открыть" : "Свернуть"} ${title}`}
      title={`${collapsed ? "Открыть" : "Свернуть"} ${title}`}
      aria-expanded={!collapsed}
      aria-controls={id}
      onClick={onToggle}
    >
      <span aria-hidden="true">{collapsed ? "›" : "‹"}</span>
    </button>
  );
  return (
    <>
      <aside
        {...props}
        id={id}
        aria-label={props["aria-label"] || title}
        className={`${className}${variant === "tool" ? ` panel-sidebar${collapsed ? " panel-sidebar--collapsed" : ""}` : ""}`}
      >
        {variant === "main" ? (
          children
        ) : (
          <>
            <div className="panel-sidebar__content" hidden={collapsed} inert={collapsed}>
              <h4 className="panel-sidebar__title">{title}</h4>
              {search && <div className="panel-sidebar__search">{search}</div>}
              {actions && <div className="panel-sidebar__actions">{actions}</div>}
              <div className="panel-sidebar__list">{children}</div>
            </div>
            {handle}
          </>
        )}
      </aside>
      {variant === "main" && handle}
    </>
  );
}
