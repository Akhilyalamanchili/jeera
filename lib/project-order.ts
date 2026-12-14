export type DropPosition = "before" | "after";

export function applyProjectOrder<T extends { id: string }>(
  projects: T[],
  order: string[],
): T[] {
  const byId = new Map(projects.map((project) => [project.id, project]));
  const seen = new Set<string>();
  const sorted: T[] = [];
  for (const id of order) {
    const project = byId.get(id);
    if (project && !seen.has(id)) {
      sorted.push(project);
      seen.add(id);
    }
  }
  for (const project of projects) {
    if (!seen.has(project.id)) sorted.push(project);
  }
  return sorted;
}

export function moveProjectId(
  order: string[],
  source: string,
  target: string,
  position: DropPosition,
): string[] {
  if (source === target) return order;
  const without = order.filter((id) => id !== source);
  const targetIndex = without.indexOf(target);
  if (targetIndex === -1) return order;
  const next = [...without];
  next.splice(
    position === "before" ? targetIndex : targetIndex + 1,
    0,
    source,
  );
  return next;
}
