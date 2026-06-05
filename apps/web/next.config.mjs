/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // M6 — "standalone" emits a self-contained tree the Dockerfile copies
  // directly. Smaller runtime image than shipping all of node_modules.
  output: "standalone",
  // Workspace TS packages need transpiling (their package.json `main`
  // points at .ts source, not compiled JS).
  transpilePackages: ["@jazzu/shared"],
  // typedRoutes was nice-to-have but disallows dynamically-built hrefs
  // (audit page builds entityLinkFor() at runtime). Re-enable in M5
  // polish once we settle on a route registry.
};

export default nextConfig;
