/** Traverse static imports in pre-order. Reuse seen across entries in one preload group. */
export function preloadDependencies(
  entry: string,
  seen: Set<string>,
  read: (name: string) => { imports: readonly string[]; styles?: Iterable<string> },
): string[] {
  const files: string[] = [];
  const pending = [entry];
  while (pending.length) {
    const name = pending.pop()!;
    if (seen.has(name)) continue;
    const { imports, styles } = read(name);
    seen.add(name);
    files.push(name);
    if (styles) {
      for (const style of styles) {
        if (seen.has(style)) continue;
        seen.add(style);
        files.push(style);
      }
    }
    // Pop the first import first, without mutating the build tool's array.
    for (let i = imports.length - 1; i >= 0; i--) pending.push(imports[i]!);
  }
  return files;
}
