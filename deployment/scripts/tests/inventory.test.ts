import { expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { lstatSync, readdirSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { buildPlan, root } from "../inventory";
import { frontends } from "../../../nginx-routing/production.json";

test("all services are registered once and selected only by exact name", () => {
  const folders = readdirSync(join(root, "services"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => entry.name);
  const plan = buildPlan();
  expect(plan.map((s) => s.name).sort()).toEqual(folders.sort());
  expect(new Set(plan.map((s) => s.port)).size).toBe(plan.length);
  expect(new Set(plan.map((s) => s.hostname)).size).toBe(plan.length);
  for (const s of plan) expect(buildPlan(s.name)).toEqual([s]);
  expect(() => buildPlan("../world-xmu")).toThrow("Unknown service");
  expect(() => buildPlan([])).toThrow("Empty service selection");
  expect(() => buildPlan(["world-xmu", "world-issues"])).toThrow("Unknown service");
  expect(() => buildPlan(["world-xmu", "world-xmu"])).toThrow("Duplicate service");
});

test("the root CLI retains every selected build:dev in order and defaults to the inventory", () => {
  const plan = (...names: string[]) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        ["run", "build:plan", "--verify", ...names.flatMap((name) => ["--service", name])],
        { cwd: root, encoding: "utf8", stdio: "pipe" },
      ),
    );
  const expected = (names?: string[]) =>
    buildPlan(names).map(({ name, directory, origin }) => ({
      name,
      directory,
      origin,
      task: "build:dev",
    }));
  const owners = ["world-suzhou", "world-changsha"];
  expect(plan(...owners)).toEqual(expected(owners));
  expect(plan()).toEqual(expected());
  expect(() => plan("missing", "world-xmu")).toThrow();
});

test("each service has a local build, matching unit and enabled proxy to its own port", async () => {
  const routing = join(root, "nginx-routing");
  for (const service of buildPlan()) {
    const pkg = await Bun.file(join(service.directory, "package.json")).json();
    expect(pkg.name).toBe(service.name);
    expect(pkg.scripts.build).toBeTruthy();
    expect(pkg.scripts["build:dev"]).toBeTruthy();
    expect(await Bun.file(join(service.directory, "bun.lock")).exists()).toBe(true);
    const filename = join(routing, "nginx/sites-available", service.hostname);
    const relative = "nginx-routing/nginx/sites-enabled/" + service.hostname;
    const enabled = join(root, relative);
    if (process.platform === "win32" && lstatSync(enabled).isFile()) {
      // Git with core.symlinks=false checks out the link target as plain text.
      const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8" });
      expect(git("config", "--bool", "core.symlinks").trim()).toBe("false");
      expect(git("ls-files", "--stage", "--", relative)).toMatch(/^120000 /);
      const target = "../sites-available/" + service.hostname;
      expect(git("show", ":" + relative)).toBe(target);
      expect(await Bun.file(enabled).text()).toBe(target);
    } else {
      expect(realpathSync(enabled)).toBe(realpathSync(filename));
    }
    const site = await Bun.file(filename).text();
    expect(site).toContain("server_name " + service.hostname + ";");
    expect(site).toContain("proxy_pass http://127.0.0.1:" + service.port + ";");
    expect(site).toContain("return 308 " + service.origin + "$request_uri;");
    const unit = (await Bun.file(join(routing, "systemd", service.unit)).text()).replaceAll(
      "\r\n",
      "\n",
    );
    expect(unit).toContain("Environment=HOST=127.0.0.1\n");
    expect(unit).toContain("Environment=PORT=" + service.port + "\n");
    expect(unit).toContain("_DATA_DIRECTORY=" + service.data + "\n");
    expect(unit).toContain("WorkingDirectory=/srv/world/services/" + service.name + "\n");
    expect(
      await Bun.file(join(service.directory, "source-code/backend-service/index.ts")).exists(),
    ).toBe(true);
  }
});

for (const [name, port, prefix] of [
  ["world-xmu-xiangan", 3023, "xiangan"],
  ["world-suzhou-nju", 3034, "nju_suzhou"],
  ["world-sjtu", 3036, "sjtu"],
] as const)
test(name + " serves campus aliases and assets directly and proxies only API and Analytics traffic", async () => {
  const [service] = buildPlan(name);
  expect(service!.port).toBe(port);
  expect(service!.mode).toBe("api");
  expect(service!.staticRoot).toBe("/srv/world/services/" + name + "/dist/client");
  const site = await Bun.file(
    join(root, "nginx-routing/nginx/sites-available", service!.hostname),
  ).text();
  expect(site).toContain("root " + service!.staticRoot + ";");
  for (const path of ["/", "/campus", "/sky-view", "/sky_view"])
    expect(site).toContain("location = " + path + " { try_files /index.html =404; }");
  expect(site).toContain("location = /campus.html { return 308 /campus$is_args$args; }");
  expect(site).toContain("location / { return 404; }");
  expect(site).toContain("max-age=31536000, immutable");
  expect(site).toContain("add_header Content-Encoding $" + prefix + "_encoding;");
  expect(site).toContain("add_header Vary $" + prefix + "_vary;");
  expect(site.match(/proxy_pass\s/g)).toHaveLength(name === "world-xmu-xiangan" ? 3 : 2);
  expect(site).toContain("location ^~ /api/ {\n        proxy_pass http://127.0.0.1:" + port + ";");
  const unit = await Bun.file(join(root, "nginx-routing/systemd", service!.unit)).text();
  expect(unit).toMatch(/^Environment=NODE_ENV=production$/m);
});

test("production keeps static and anonymous telemetry traffic outside the Bun API", async () => {
  const [service] = buildPlan("world-xmu");
  expect(service!.mode).toBe("api");
  const config = await Bun.file(
    join(root, "nginx-routing/nginx/sites-available", service!.hostname),
  ).text();
  expect(config).toContain("root " + service!.staticRoot + ";");
  expect(config).toContain("client_max_body_size 8k;");
  expect(config).toContain("location = /api/account/member { return 404; }");
  // Without an exact match the slash-terminated proxy redirects session reads.
  const game = config.split(/server \{\s+listen 443 ssl http2;/)[1]!;
  const account = game.match(/^\s*location = \/api\/account \{([^}]*)\}/m)?.[1] ?? "";
  expect(account).toContain("proxy_pass http://127.0.0.1:3022;");
  expect(account).not.toMatch(/client_max_body_size|proxy_set_header Cookie|return |rewrite /);
  expect(account).toContain('proxy_set_header Authorization "";');
  expect(account).toContain("proxy_set_header Host $host;");
  expect(account).toContain("proxy_set_header X-Real-IP $remote_addr;");
  expect(account).toContain("proxy_set_header X-Forwarded-Proto $scheme;");
  expect(account).toContain("proxy_intercept_errors off;");
  expect(account).toContain("access_log off;");
  expect(config.match(/proxy_pass http:\/\/127\.0\.0\.1:/g)).toHaveLength(7);
  const accounts = config.split("location ^~ /api/account/ {")[1]!.split("}")[0]!;
  expect(accounts).toContain("client_max_body_size 96k;");
  expect(accounts).toContain("proxy_pass http://127.0.0.1:3022;");
  expect(accounts).toContain("proxy_set_header X-Real-IP $remote_addr;");
  expect(accounts).toContain("access_log off;");
  const live = buildPlan("world-xmu")[0]!;
  if (!("social" in live)) throw Error("Missing live campus companion");
  expect(buildPlan().some((s) => s.port === live.social.port)).toBe(false);
  const social = await Bun.file(join(root, "nginx-routing/systemd", live.social.unit)).text();
  expect(social).toContain("Environment=PORT=" + live.social.port);
  expect(social).toContain("Environment=WORLD_XMU_DATA_DIRECTORY=" + live.social.data);
  expect(social).toContain("CPUQuota=10%");
  expect(social).toContain("MemoryMax=160M");
  expect(social).toContain("PartOf=world-xmu.service");
  expect(config).toContain(
    "location ^~ /api/campus/ {\n        proxy_pass http://127.0.0.1:" + live.social.port + ";",
  );
  expect(config).toContain("proxy_set_header Upgrade $http_upgrade;");
  expect(config).toContain("proxy_set_header Connection $xmu_socket;");
  expect(config).toMatch(/location \^~ \/api\/ \{\s+proxy_pass http:\/\/127\.0\.0\.1:3022;/);
  expect(config).toContain('"POST:https://world-xmu.leikunx.com" 1;');
  expect(config).toContain("proxy_pass https://analytics.leikunx.com;");
  expect(config).toContain("proxy_pass_request_headers off;");
  expect(config).toContain("proxy_ssl_verify on;");
  expect(config).toContain("client_max_body_size 2k;");
  expect(config.match(/location = \/a535fc15ff8fc233661c047ea66cac62\.txt/g)).toHaveLength(2);
});

test("one static issue board exposes the public list and details, without game save or write routes", async () => {
  const [site] = frontends;
  expect(site).toEqual({
    hostname: "world-issues.leikunx.com",
    service: "world-xmu",
    entry: "issues.html",
    mode: "read-only",
    api: "/api/issues",
  });
  const [service] = buildPlan(site!.service);
  const source = await Bun.file(
    join(root, "nginx-routing/nginx/sites-available", service!.hostname),
  ).text();
  const board = source.split("server_name " + site!.hostname + ";")[2]!;
  expect(board).toContain("root " + service!.staticRoot + ";");
  const entry = board.split("location = / {")[1]!.split("\n    }")[0]!;
  expect(entry).toContain("types { }");
  expect(entry).toContain("default_type text/html;");
  expect(entry).toContain("try_files /issues.html$xmu_suffix /issues.html =404;");
  expect(board).toContain("add_header Vary $xmu_vary;");
  expect(board).toContain("add_header Content-Encoding $xmu_encoding;");
  expect(board).toContain("location = /issues.html { return 308 /$is_args$args; }");
  expect(board).toContain("location ~ ^/api/issues(/[1-9][0-9]*(/images/[1-6](/thumb)?)?)?$");
  expect(board).toContain("if ($request_method !~ ^(GET|HEAD)$) { return 405; }");
  expect(board).not.toContain("/api/save");
  expect(board).not.toContain("/api/account");
  expect(board).not.toContain("location ^~ /api/");
  expect(board).not.toContain("_telemetry");
  expect(board).not.toContain("/api/submit_issue");
  const read = source.split("location ^~ /api/issues {")[1]!.split("}")[0]!;
  expect(read).toContain("limit_req zone=xmu_issue_read burst=24 nodelay;");
  const write = source.split("location = /api/submit_issue {")[1]!.split("}")[0]!;
  expect(write).toContain("limit_req zone=xmu_issue_create burst=3 nodelay;");
  expect(write).toContain("client_max_body_size 5m;");
  expect(source.match(/client_max_body_size 5m;/g)).toHaveLength(1);
  expect(source).toContain(
    "~^(GET|HEAD):/api/issues(/[1-9][0-9]*(/images/[1-6](/thumb)?)?)?$ $binary_remote_addr;",
  );
  for (const scope of [write, read, board]) {
    expect(scope).toContain('proxy_set_header Cookie "";');
    expect(scope).toContain('proxy_set_header Authorization "";');
    expect(scope).toContain("access_log off;");
  }
  expect(source).toContain('"POST:/api/submit_issue" $binary_remote_addr;');
});

test("only hashed UJS assets can fall back to the outgoing campus client", async () => {
  const [service] = buildPlan("world-ujs");
  const site = await Bun.file(join(root, "nginx-routing/nginx/sites-available", service!.hostname)).text();
  const prior = "root /srv/world/services/world-ujs-previous/dist/client;";
  expect(site.split(prior)).toHaveLength(4);
  const groups = [
    ["js", "application/javascript", ["world"]],
    ["webp", "image/webp", ["campus", "sky"]],
    ["bin", "application/octet-stream", ["atlas", "engine", "hill", "base", "tile", "views", "land", "water", "hero"]],
  ] as const;
  const names = groups.flatMap(([, , prefixes]) => [...prefixes]);
  expect(site.match(/try_files [^;]* @prior_/g)).toHaveLength(groups.length);
  for (const [ext, mime, allowed] of groups) {
    const lookup = ext === "js" ? "try_files $uri$ujs_suffix $uri " : "try_files $uri ";
    const name = "@prior_" + ext;
    expect(site.split(lookup + name + ";")).toHaveLength(2);
    const block = site.split("location " + name + " {")[1]!.split("\n    }")[0]!;
    expect(block).toContain(prior);
    expect(block).toContain("default_type " + mime + ";");
    expect(block).toContain(lookup + "=404;");
    expect(block).not.toContain("proxy_pass");
    const pattern = block.match(/if \(\$uri !~ "([^"]+)"\) \{ return 404; \}/)![1]!;
    const matches = new RegExp(pattern);
    for (const prefix of [...names, "unknown"]) {
      const stem = "/assets/" + prefix;
      const valid = stem + "-abcdef01." + ext;
      expect(matches.test(valid)).toBe(allowed.some(n => n === prefix));
      for (const path of [
        stem + "." + ext, stem + "-abcdef012." + ext, stem + "-ABCDEF01." + ext,
        stem + "-abcdef0g." + ext, stem + "-abcdef01X" + ext, valid + ".gz", valid + ".br",
        valid.replace("/assets/", "/assets/nested/"), "/api/health", "/index.html", "/",
      ]) expect(matches.test(path)).toBe(false);
    }
  }
  const script = await Bun.file(join(root, "deployment/scripts/activate-zhangzhou.sh")).text();
  expect(script).toMatch(/world-xmu-malaysia\|world-ujs\)\s+prior=\$current-previous/);
});

test("an open game and board can finish loading a previous hashed script or style", async () => {
  const [service] = buildPlan("world-xmu");
  const source = await Bun.file(
    join(root, "nginx-routing/nginx/sites-available", service!.hostname),
  ).text();
  const secure = source.split(/server \{\s+listen 443 ssl http2;/).slice(1);
  expect(secure).toHaveLength(2);
  for (const server of secure) {
    const prior = "root /srv/world/services/world-xmu-previous/dist/client;";
    const game = server.includes("server_name world-xmu.leikunx.com;");
    expect(server.split(prior)).toHaveLength(game ? 4 : 3);
    for (const [ext, mime] of [
      ["js", "application/javascript"],
      ["css", "text/css"],
    ] as const) {
      const name = "@prior_" + ext;
      const rule = server.split("try_files $uri$xmu_suffix $uri " + name + ";");
      expect(rule).toHaveLength(2);
      const from = rule[0]!.split('location ~ "').at(-1)!.split('"')[0]!;
      const matches = new RegExp(from);
      expect(matches.test("/assets/feedback-Bp_sng6t." + ext)).toBe(true);
      for (const file of [
        "/assets/feedback." + ext,
        "/assets/nested/feedback-Bp_sng6t." + ext,
        "/assets/feedback-Bp_sng6t." + ext + ".br",
        "/assets/feedback-Bp_sng6t.glb",
        "/assets/feedback-Bp_sng6t." + (ext === "js" ? "css" : "js"),
        "/api/issues",
        "/",
      ])
        expect(matches.test(file)).toBe(false);
      const block = server.split("location " + name + " {")[1]!.split("\n    }")[0]!;
      expect(block).toContain(prior);
      expect(block).toContain("default_type " + mime + ";");
      expect(block).toContain("try_files $uri$xmu_suffix $uri =404;");
      expect(block).not.toContain("proxy_pass");
    }
  }
});

test("an open recital can finish its prior playlist only on the game host", async () => {
  const [service] = buildPlan("world-xmu");
  const source = await Bun.file(
    join(root, "nginx-routing/nginx/sites-available", service!.hostname),
  ).text();
  const [game, board] = source.split(/server \{\s+listen 443 ssl http2;/).slice(1);
  expect(game).toContain("server_name world-xmu.leikunx.com;");
  expect(board).not.toContain("@prior_recording");
  const rule = game!.split("try_files $uri @prior_recording;");
  expect(rule).toHaveLength(2);
  const header = rule[0]!.split('location ~ "').at(-1)!;
  const matches = new RegExp(header.split('"')[0]!);
  expect(header).toContain("default_type application/octet-stream;");
  expect(rule[1]).toContain("location ~ ^/assets/(materials/)?");
  for (const name of ["beethoven", "brahms", "dvorak"]) {
    expect(matches.test("/assets/rec-" + name + "-0123456789abcdef.part")).toBe(true);
  }
  for (const path of [
    "/assets/rec-beethoven.part",
    "/assets/rec-brahms-0123456789abcdef.part.br",
    "/assets/rec-dvorak-0123456789abcdeg.part",
    "/assets/rec-other-0123456789abcdef.part",
    "/assets/materials/rec-dvorak-0123456789abcdef.part",
    "/api/rec-dvorak-0123456789abcdef.part",
  ])
    expect(matches.test(path)).toBe(false);
  const fallback = game!.split("location @prior_recording {")[1]!.split("\n    }")[0]!;
  expect(fallback).toContain("root /srv/world/services/world-xmu-previous/dist/client;");
  expect(fallback).toContain("default_type application/octet-stream;");
  expect(fallback).toContain("try_files $uri =404;");
  expect(fallback).not.toContain("proxy_pass");
});

test("pages and icons negotiate sidecars and only content-addressed model URLs are immutable", async () => {
  const [service] = buildPlan("world-xmu");
  const config = await Bun.file(
    join(root, "nginx-routing/nginx/sites-available", service!.hostname),
  ).text();
  expect(config).toContain("add_header Vary $xmu_vary;");
  expect(config).toContain("add_header Content-Encoding $xmu_encoding;");
  expect(config).toContain("add_header Cache-Control $xmu_cache;");
  expect(config).toContain(
    String.raw`~^/(index\.html|campus\.html|issues\.html|favicon\.svg)(\.(br|gz))?$ Accept-Encoding;`,
  );
  for (const [route, type, file] of [
    ["/", "text/html", "/index.html"],
    ["/sky-view", "text/html", "/campus.html"],
    ["/campus", "text/html", "/campus.html"],
    ["/favicon.svg", "image/svg+xml", "$uri"],
  ]) {
    const block = config.split("location = " + route + " {")[1]?.split("\n    }")[0];
    expect(block).toContain("types { }");
    expect(block).toContain("default_type " + type + ";");
    expect(block).toContain("try_files " + file + "$xmu_suffix " + file + " =404;");
  }
  const map = config.split("map $uri $xmu_cache {")[1]!.split("\n}")[0]!;
  expect(map).toContain('default "no-cache";');
  const rules = Array.from(
    map.matchAll(/^\s*"?~(\^\S+\$)"? "public, max-age=31536000, immutable";/gm),
    ([, pattern]) => new RegExp(pattern!),
  );
  const cached = (file: string) => rules.some((rule) => rule.test("/assets/" + file));
  expect(cached("roster-portraits-zX_78bY0.webp")).toBe(true);
  expect(cached("roster-portraits.webp")).toBe(false);
  expect(cached("roster-portraits-zX_78bY0.webp.gz")).toBe(false);
  // Evaluate all immutable rules so a broader match cannot override the
  // model and image restrictions. Packed pieces have no HTTP sidecars.
  expect(rules.length).toBe(map.match(/immutable";/g)?.length ?? 0);
  for (const ending of ["", ".br", ".gz"]) {
    expect(cached("transit-0_b-xY80.js" + ending)).toBe(true);
    expect(cached("transit-map-0_b-xY80.css" + ending)).toBe(true);
    expect(cached("transit-0123456789abcdef.bin" + ending)).toBe(ending === "");
    for (const file of [
      "transit.bin",
      "transit-0123456789abcde.bin",
      "transit-0123456789ABCDEF.bin",
      "transit.glb",
      "transit-1234567.glb",
      "transit-0_b-xY80.glb",
      "campus-site.glb",
      "watersports.glb",
      "siming-v3.bin",
    ])
      expect(cached(file + ending)).toBe(false);
  }
  for (const name of [
    "campus-site",
    "campus-overview",
    "campus-white",
    "siming-gate",
    "siming-detail",
    "hero",
    "egret",
    "changfeng",
    "lanyu",
    "lanyu-lite",
    "qingxian-lite",
    "linling-lite",
    "lingchuan-lite",
    "tingxue-lite",
    "yanfei-lite",
    "qitang-lite",
    "chenzhou-lite",
    "yelan-lite",
    "linyu-lite",
    "zhiqing-lite",
    "qingxian",
    "linling",
    "lingchuan",
    "tingxue",
    "yanfei",
    "qitang",
    "chenzhou",
    "yelan",
    "linyu",
    "zhiqing",
    "ironman",
    "watersports",
    "kayak",
    "sup",
    "transit",
    "luxun",
    "chen-jiageng",
    "library-letters",
    "jiannan-letters",
    "haiyun-gables",
    "jiannan-eaves",
    "qunxian-carvings",
    "songen-bays",
    "furong-arcade",
    "jiannan-hall",
    "ziqin-centre",
    "danan-plaque",
    "qunxian-plaque",
    "baicheng-plaque",
    "south-plaque",
    "luxun-plaque",
  ])
    expect(cached(name + "-0123456789abcdef.bin")).toBe(true);
  for (const prefix of ["materials/tree-v1", "seedream-library"]) {
    expect(cached(prefix + "-0123456789abcdef.part")).toBe(true);
    expect(cached(prefix + "-0123456789abcdef.part.gz")).toBe(false);
    expect(cached(prefix + ".part")).toBe(false);
    expect(cached(prefix + ".webp")).toBe(false);
  }
  expect(config).toContain("location = /assets/osm-siming.json {");
  expect(config).toContain("gzip_static always;");
  expect(config).toContain("gunzip on;");
  for (const name of [
    "hero.bin",
    "hero-0123456789abcdef.bin.br",
    "egret.bin",
    "egret.glb",
    "egret-0123456789abcde.bin",
    "egret-0123456789ABCDEF.bin",
    "egret-0123456789abcdef.bin.gz",
    "changfeng.bin",
    "changfeng.glb",
    "changfeng-0123456789abcde.bin",
    "changfeng-0123456789ABCDEF.bin",
    "changfeng-0123456789abcdef.bin.gz",
    "siming-v1.bin",
    "siming-v2.bin.br",
    "siming-v3.bin.gz",
    "hero-v1.bin",
    "hero-v1.bin.br",
    "campus-site-v2.bin.gz",
    "hero-0123456789abcdef.bin.old",
    "other-0123456789abcdef.bin",
    "hero-01234567.bin",
  ])
    expect(cached(name)).toBe(false);
});

test("only the four XMU game hosts route same-origin live play to one capped process", async () => {
  const [owner] = buildPlan("world-xmu");
  if (!owner || !("social" in owner)) throw Error("Missing shared campus service");
  const { campuses, port } = owner.social;
  expect(Object.values(campuses).sort()).toEqual(["malaysia", "siming", "xiangan", "zhangzhou"]);
  for (const service of buildPlan()) {
    const config = await Bun.file(
      join(root, "nginx-routing/nginx/sites-available", service.hostname),
    ).text();
    const targets = config.split("proxy_pass http://127.0.0.1:" + port + ";").length - 1;
    if (!Object.hasOwn(campuses, service.name)) {
      expect(targets).toBe(0);
      continue;
    }
    expect(targets).toBe(1);
    const block = config.match(/location \^~ \/api\/campus\/ \{([^}]+)\}/)?.[1] ?? "";
    expect(block).toContain("proxy_pass http://127.0.0.1:" + port + ";");
    expect(block).toContain("proxy_set_header Host $host;");
    expect(block).toContain("proxy_set_header Upgrade $http_upgrade;");
    expect(block).toContain("proxy_read_timeout 90s;");
    expect(block).toContain("limit_req zone=");
    expect(block).toContain("access_log off;");
    expect(block).not.toContain("proxy_set_header Cookie");
    expect(block).not.toContain("proxy_set_header Origin");
  }
});
