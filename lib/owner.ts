// Anonymous per-browser ID: scripts are saved under it, no login needed.
export function ownerId(): string {
  if (typeof window === "undefined") return "";
  let id = localStorage.getItem("sp_owner");
  if (!id) { id = crypto.randomUUID(); localStorage.setItem("sp_owner", id); }
  return id;
}
