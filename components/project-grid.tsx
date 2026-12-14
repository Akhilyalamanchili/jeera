"use client";
import Link from "next/link";
import { FolderKanban, GripVertical } from "lucide-react";
import { useRef, useState } from "react";
import { projectTone } from "@/lib/domain";
import type { DropPosition } from "@/lib/project-order";
import type { Project } from "@/lib/types";
import { Badge, More, Panel } from "./presentation";
import { useProjectOrder } from "./use-project-order";

export function ProjectGrid({
  projects,
  scope,
}: {
  projects: Project[];
  scope: string;
}) {
  const { ordered, move } = useProjectOrder(projects, scope);
  const [dragging, setDragging] = useState<string | null>(null);
  const [drop, setDrop] = useState<{
    id: string;
    position: DropPosition;
  } | null>(null);
  const draggingRef = useRef<string | null>(null);

  function dropPosition(event: React.DragEvent<HTMLElement>): DropPosition {
    const rect = event.currentTarget.getBoundingClientRect();
    return event.clientX < rect.left + rect.width / 2 ? "before" : "after";
  }

  function endDrag() {
    draggingRef.current = null;
    setDragging(null);
    setDrop(null);
  }

  function moveByOffset(id: string, offset: number) {
    const index = ordered.findIndex((project) => project.id === id);
    if (index < 0) return;
    const target = ordered[index + offset];
    if (!target) return;
    move(id, target.id, offset < 0 ? "before" : "after");
  }

  return (
    <div className="cards-grid project-cards">
      {ordered.map((project) => (
        <div
          className={[
            "project-card-wrap",
            dragging === project.id ? "dragging" : "",
            drop?.id === project.id ? "drop-" + drop.position : "",
          ]
            .filter(Boolean)
            .join(" ")}
          key={project.id}
          draggable
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", project.id);
            draggingRef.current = project.id;
            setDragging(project.id);
          }}
          onDragEnd={endDrag}
          onDragOver={(event) => {
            const source =
              draggingRef.current ||
              event.dataTransfer.getData("text/plain");
            if (!source || source === project.id) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            setDrop({ id: project.id, position: dropPosition(event) });
          }}
          onDrop={(event) => {
            event.preventDefault();
            const source =
              draggingRef.current ||
              event.dataTransfer.getData("text/plain");
            if (source && source !== project.id)
              move(source, project.id, dropPosition(event));
            endDrag();
          }}
        >
          <Panel>
            <div className="team-card project-card">
              <div className="project-card-top">
                <span
                  className={
                    "team-symbol project-avatar tone-" +
                    projectTone(project.key)
                  }
                  aria-hidden="true"
                >
                  <FolderKanban size={21} />
                </span>
                <span className="tags">
                  {project.team_id ? null : <Badge>Personal</Badge>}
                  <Badge>{project.status}</Badge>
                </span>
                <button
                  type="button"
                  className="card-grip"
                  aria-label={"Reorder " + project.name}
                  title="Drag to reorder · Alt+↑/↓"
                  onKeyDown={(event) => {
                    if (!event.altKey) return;
                    if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                      event.preventDefault();
                      moveByOffset(project.id, -1);
                    } else if (
                      event.key === "ArrowRight" ||
                      event.key === "ArrowDown"
                    ) {
                      event.preventDefault();
                      moveByOffset(project.id, 1);
                    }
                  }}
                >
                  <GripVertical size={15} />
                </button>
              </div>
              <h2>
                <Link href={"/projects/" + project.id} draggable={false}>
                  {project.name}
                </Link>
              </h2>
              <p>{project.description}</p>
              <div className="split">
                <Badge tone="rose">{project.key}</Badge>
                <More href={"/projects/" + project.id}>Open project</More>
              </div>
            </div>
          </Panel>
        </div>
      ))}
    </div>
  );
}
