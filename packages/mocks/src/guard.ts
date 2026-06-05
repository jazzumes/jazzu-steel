// prompt.md §7: do NOT ship mock data to production. The production build
// must fail if these generators are imported. We throw at module load.
if (process.env.NODE_ENV === "production") {
  throw new Error(
    "@jazzu/mocks must not be imported in production builds. " +
      "Move this import behind a dev-only path or remove it.",
  );
}
