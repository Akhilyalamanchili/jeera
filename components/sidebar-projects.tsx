"use client";
import { WorkspaceLink as Link } from "./workspace-link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Columns3,
  FolderKanban,
  GitBranch,
  GripVertical,
  Layers3,
  LayoutDashboard,
  Settings,
  Star,
} from "lucide-react";
import { projectTone } from "@/lib/domain";
import { moveProjectId, type DropPosition } from "@/lib/project-order";
import type { ProjectWithAccess } from "@/lib/types";
import {
  parseBoolean,
  parseStringList,
  usePersistentState,
} from "./use-persistent-state";
import { useProjectOrder } from "./use-project-order";

const views = [
  ["Overview", "", LayoutDashboard],
  ["Board", "/board", Columns3],
  ["Hierarchy", "/hierarchy", Layers3],
  ["Sprints", "/sprints", CalendarDays],
  ["Activity", "/activity", Activity],
  ["GitHub", "/github", GitBranch],
  ["Settings", "/settings", Settings],
] as const;

export function SidebarProjects({
  projects,
  scope,
  onNavigate,
}: {
  projects: ProjectWithAccess[];
  scope: string;
  onNavigate?: () => void;
}) {
  const path = usePathname();
  const keyPrefix = "jeera:sidebar:" + scope + ":";
  const [projectsOpen, setProjectsOpen] = usePersistentState(
    keyPrefix + "projects-open",
    true,
    parseBoolean,
  );
  const [favoritesOpen, setFavoritesOpen] = usePersistentState(
    keyPrefix + "favorites-open",
    true,
    parseBoolean,
  );
  const [expanded, setExpanded, expandedReady] = usePersistentState(
    keyPrefix + "expanded",
    [],
    parseStringList,
  );
  const [favorites, setFavorites] = usePersistentState(
    keyPrefix + "favorites",
    [],
    parseStringList,
  );
  const { ordered, move } = useProjectOrder(projects, scope);
  const [dragging, setDragging] = useState<string | null>(null);
  const [drop, setDrop] = useState<{
    id: string;
    position: DropPosition;
  } | null>(null);
  const [favoriteDrop, setFavoriteDrop] = useState(false);
  const draggingRef = useRef<string | null>(null);

  const activeProject = ordered.find(
    (project) =>
      path === "/projects/" + project.id ||
      path.startsWith("/projects/" + project.id + "/"),
  );
  const activeProjectId = activeProject?.id;
  useEffect(() => {
    if (!expandedReady || !activeProjectId) return;
    setExpanded((current) =>
      current.includes(activeProjectId)
        ? current
        : [...current, activeProjectId],
    );
  }, [activeProjectId, expandedReady, setExpanded]);

  const favoriteProjects = useMemo(
    () =>
      favorites
        .map((id) => ordered.find((project) => project.id === id))
        .filter((project): project is ProjectWithAccess => Boolean(project)),
    [favorites, ordered],
  );

  function endDrag() {
    draggingRef.current = null;
    setDragging(null);
    setDrop(null);
    setFavoriteDrop(false);
  }

  function startDrag(
    event: React.DragEvent<HTMLElement>,
    projectId: string,
  ) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", projectId);
    event.dataTransfer.setData("application/x-jeera-project", projectId);
    draggingRef.current = projectId;
    setDragging(projectId);
  }

  function dragSource(event?: React.DragEvent<HTMLElement>) {
    return (
      draggingRef.current ||
      event?.dataTransfer.getData("application/x-jeera-project") ||
      event?.dataTransfer.getData("text/plain") ||
      null
    );
  }

  function dropPosition(event: React.DragEvent<HTMLElement>): DropPosition {
    const rect = event.currentTarget.getBoundingClientRect();
    return event.clientY < rect.top + rect.height / 2 ? "before" : "after";
  }

  function toggleExpanded(id: string) {
    setExpanded((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  function toggleFavorite(id: string) {
    setFavorites((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  function moveByOffset(id: string, offset: number, favoriteList = false) {
    const list = favoriteList ? favoriteProjects : ordered;
    const index = list.findIndex((project) => project.id === id);
    if (index < 0) return;
    const target = list[index + offset];
    if (!target) return;
    const position: DropPosition = offset < 0 ? "before" : "after";
    if (favoriteList) {
      setFavorites((current) =>
        moveProjectId(
          current.filter((item) =>
            favoriteProjects.some((project) => project.id === item),
          ),
          id,
          target.id,
          position,
        ),
      );
    } else {
      move(id, target.id, position);
    }
  }

  function dropOnFavorite(
    targetId: string,
    source: string,
    position: DropPosition,
  ) {
    if (!favorites.includes(source)) {
      const next = [...favorites];
      const index = next.indexOf(targetId);
      next.splice(position === "before" ? index : index + 1, 0, source);
      setFavorites(next);
      return;
    }
    setFavorites(moveProjectId(favorites, source, targetId, position));
  }

  function renderProject(
    project: ProjectWithAccess,
    list: "projects" | "favorites",
  ) {
    const canExpand = list === "projects";
    const open = canExpand && expanded.includes(project.id);
    const active = activeProject?.id === project.id;
    const favorite = favorites.includes(project.id);
    const viewsId = "project-views-" + project.id;
    return (
      <div
        className={
          "project-item" + (dragging === project.id ? " dragging" : "")
        }
        key={project.id}
      >
        <div
          className={[
            "project-row",
            active ? "active" : "",
            drop?.id === project.id ? "drop-" + drop.position : "",
          ]
            .filter(Boolean)
            .join(" ")}
          draggable
          onDragStart={(event) => startDrag(event, project.id)}
          onDragEnd={endDrag}
          onDragOver={(event) => {
            const source = dragSource(event);
            if (!source || source === project.id) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            setDrop({ id: project.id, position: dropPosition(event) });
          }}
          onDrop={(event) => {
            event.preventDefault();
            const source = dragSource(event);
            if (source && source !== project.id) {
              const position = dropPosition(event);
              if (list === "favorites")
                dropOnFavorite(project.id, source, position);
              else move(source, project.id, position);
            }
            endDrag();
          }}
        >
          {canExpand ? (
            <button
              type="button"
              className="project-expand"
              aria-label={
                (open ? "Collapse " : "Expand ") + project.name + " views"
              }
              aria-expanded={open}
              aria-controls={viewsId}
              onClick={() => toggleExpanded(project.id)}
            >
              <ChevronRight size={13} className={open ? "open" : undefined} />
            </button>
          ) : (
            <span className="project-expand" aria-hidden="true" />
          )}
          <Link
            href={"/projects/" + project.id}
            className="project-link"
            draggable={false}
            title={project.name}
            aria-current={
              path === "/projects/" + project.id ? "page" : undefined
            }
            onClick={onNavigate}
          >
            <span
              className={"project-avatar tone-" + projectTone(project.key)}
              aria-hidden="true"
            >
              {project.key.slice(0, 1)}
            </span>
            <span className="project-name">{project.name}</span>
          </Link>
          <button
            type="button"
            className={"project-star" + (favorite ? " starred" : "")}
            aria-label={
              (favorite ? "Remove " : "Add ") +
              project.name +
              (favorite ? " from favorites" : " to favorites")
            }
            title={favorite ? "Remove from favorites" : "Add to favorites"}
            onClick={() => toggleFavorite(project.id)}
          >
            <Star size={13} fill={favorite ? "currentColor" : "none"} />
          </button>
          <button
            type="button"
            className="project-grip"
            aria-label={"Reorder " + project.name}
            title="Drag to reorder · Alt+↑/↓"
            onKeyDown={(event) => {
              if (!event.altKey) return;
              if (event.key === "ArrowUp") {
                event.preventDefault();
                moveByOffset(project.id, -1, list === "favorites");
              } else if (event.key === "ArrowDown") {
                event.preventDefault();
                moveByOffset(project.id, 1, list === "favorites");
              }
            }}
          >
            <GripVertical size={13} />
          </button>
        </div>
        {open && (
          <div className="project-views" id={viewsId}>
            {views
              .filter(
                ([, segment]) =>
                  segment !== "/settings" || project.canManage,
              )
              .map(([label, segment, Icon]) => {
                const href = "/projects/" + project.id + segment;
                const current = segment
                  ? path === href || path.startsWith(href + "/")
                  : path === "/projects/" + project.id;
                return (
                  <Link
                    key={segment}
                    href={href}
                    className={
                      current ? "project-view active" : "project-view"
                    }
                    aria-current={current ? "page" : undefined}
                    onClick={onNavigate}
                  >
                    <Icon size={13} />
                    <span>{label}</span>
                  </Link>
                );
              })}
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      {favoriteProjects.length > 0 && (
        <section className="nav-section favorites-section">
          <div
            className={
              "nav-heading-row" + (favoriteDrop ? " drop-target" : "")
            }
            onDragOver={(event) => {
              const source = dragSource(event);
              if (!source || favorites.includes(source)) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              setFavoriteDrop(true);
            }}
            onDragLeave={(event) => {
              if (
                !event.currentTarget.contains(
                  event.relatedTarget as Node | null,
                )
              )
                setFavoriteDrop(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              const source = dragSource(event);
              if (source && !favorites.includes(source))
                setFavorites((current) => [...current, source]);
              endDrag();
            }}
          >
            <button
              type="button"
              className="nav-heading"
              aria-expanded={favoritesOpen}
              onClick={() => setFavoritesOpen((open) => !open)}
            >
              <ChevronDown
                size={13}
                className={favoritesOpen ? undefined : "rotated"}
              />
              <span className="nav-heading-label">Favorites</span>
              <b className="nav-count">{favoriteProjects.length}</b>
            </button>
          </div>
          {favoritesOpen && (
            <div className="project-tree">
              {favoriteProjects.map((project) =>
                renderProject(project, "favorites"),
              )}
            </div>
          )}
        </section>
      )}
      <section className="nav-section projects-section">
        <div className="nav-heading-row">
          <button
            type="button"
            className="nav-heading"
            aria-expanded={projectsOpen}
            onClick={() => setProjectsOpen((open) => !open)}
          >
            <ChevronDown
              size={13}
              className={projectsOpen ? undefined : "rotated"}
            />
            <span className="nav-heading-label">Projects</span>
            <b className="nav-count">{projects.length}</b>
          </button>
          <Link
            href="/projects"
            className={
              "nav-action" + (path === "/projects" ? " active" : "")
            }
            aria-label="All projects"
            title="All projects"
            aria-current={path === "/projects" ? "page" : undefined}
            onClick={onNavigate}
          >
            <FolderKanban size={14} />
          </Link>
        </div>
        {projectsOpen &&
          (ordered.length ? (
            <div className="project-tree">
              {ordered.map((project) => renderProject(project, "projects"))}
            </div>
          ) : (
            <Link
              href="/projects"
              className="project-empty"
              onClick={onNavigate}
            >
              Create your first project
            </Link>
          ))}
      </section>
    </>
  );
}
