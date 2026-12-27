export function selectReleaseCases(checks, args) {
  if (args.length === 0) return checks;

  const [option, list] = args;
  if (option !== "--only" || args.length !== 2 || !list)
    throw Error("Use --only with a comma-separated list of release case names");

  const names = new Set(list.split(","));
  if ([...names].some((name) => !name || /\s/.test(name)))
    throw Error("Release case names must be nonempty and contain no whitespace");

  const available = new Set(checks.map((check) => check.name));
  const unknown = [...names].filter((name) => !available.has(name));
  if (unknown.length) throw Error("Unknown release case names " + unknown.join(", "));

  return checks.filter((check) => names.has(check.name));
}
