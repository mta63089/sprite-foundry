import type { Project } from "./model";
function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("sprite-foundry", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("projects", { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function saveProject(project: Project) {
  if (project.id === "sample") return;
  const database = await db();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction("projects", "readwrite");
      tx.objectStore("projects").put(project);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    database.close();
  }
}
export async function listProjects(): Promise<Project[]> {
  const database = await db();
  try {
    return await new Promise((resolve, reject) => {
      const req = database
        .transaction("projects", "readonly")
        .objectStore("projects")
        .getAll();
      req.onsuccess = () =>
        resolve(
          (req.result as Project[]).sort((a, b) => b.updated - a.updated),
        );
      req.onerror = () => reject(req.error);
    });
  } finally {
    database.close();
  }
}
export async function deleteProject(id: string) {
  const database = await db();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction("projects", "readwrite");
      tx.objectStore("projects").delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    database.close();
  }
}
