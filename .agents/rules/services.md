# Service development

- Each service owns its `package.json` and `bun.lock` in `services/<name>`. Keep frontend, backend and build adapters in `source-code/frontend-web-ux`, `source-code/backend-service` and `source-code/development-automation`. Place tests in the owning area's `tests/` directory. Keep service docs under `not-code/`.
- Put reusable packages in `services-libraries/<name>` with an `@libraries/<name>` package name. Install dependencies from the owning service after changing a local package. Keep the root commands dependency-free.
- Choose browser tests from the affected routes and their shared dependencies.
- Build output is `services/<name>/dist/client/`.

## Client resources and loading

These rules apply to every service.

- Keep each splittable file in `dist/client/` **under 100 KB (100,000 bytes)**, including JavaScript, styles, models, textures, map data and precompressed variants. Split generated assets at build time and preserve the source files. Document any file that must remain whole and why.
- Load only the JavaScript and assets required for the current route, scene, device and saved position. Load optional features on demand. Keep unrelated downloads out of the path to the first interactive frame.
- Once the page is interactive and required resources are ready, prefetch likely nearby resources at low priority with limited concurrency. Pause speculative downloads on hidden tabs, offline or slow connections, and with Data Saver enabled. Give explicit actions priority and reuse in-flight requests and cached chunks.
- Use content hashes for cacheable chunks. Check file sizes and reconstruction in the build. Verify cold and repeat visits in a browser, including request order, cache reuse and on-demand loading with prefetch disabled.
