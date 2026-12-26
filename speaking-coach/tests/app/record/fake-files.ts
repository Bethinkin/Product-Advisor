/** An in-memory stand-in for expo-file-system. `root` changes the way iPhone moves an app's folder. */
export const disk = new Map<string, string>();
export const phone = { root: "file:///container-1/Documents" };

const join = (parts: (string | { uri: string })[]) =>
  parts.map((p) => (typeof p === "string" ? p : p.uri)).join("/");

export class Directory {
  uri: string;
  constructor(...parts: (string | { uri: string })[]) { this.uri = join(parts); }
  create() {}
  list() {
    return [...disk.keys()].filter((k) => k.startsWith(`${this.uri}/`)).map((k) => new File(k));
  }
}

export class File {
  uri: string;
  constructor(...parts: (string | { uri: string })[]) { this.uri = join(parts); }
  get name() { return this.uri.split("/").at(-1)!; }
  get exists() { return disk.has(this.uri); }
  delete() { if (!disk.delete(this.uri)) throw new Error("no such file"); }
  writeSync(text: string) { disk.set(this.uri, text); }
  textSync() {
    const text = disk.get(this.uri);
    if (text === undefined) throw new Error("no such file");
    return text;
  }
  async arrayBuffer() { return new TextEncoder().encode(this.textSync()).buffer; }
  moveSync(to: File) {
    if (to.exists) throw new Error("destination exists");
    to.writeSync(this.textSync());
    this.delete();
    this.uri = to.uri;
  }
}

export const Paths = { get document() { return new Directory(phone.root); } };

/** The app restarts after an update, and iPhone gives it a new folder with the same files. */
export function moveContainer() {
  const next = "file:///container-2/Documents";
  for (const [uri, text] of [...disk]) {
    disk.delete(uri);
    disk.set(uri.replace(phone.root, next), text);
  }
  phone.root = next;
}
