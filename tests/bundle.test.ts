import path from "node:path";
import { build, type Rollup } from "vite";
import { describe, expect, it } from "vitest";

// A bundler keeps every export of a module whose namespace object escapes, so
// the zod handler takes only `toJSONSchema` from `zod/v4/core`, which keeps
// zod's locales out of an app that bundles it. Rollup deoptimizes code that a
// `try` calls unless `tryCatchDeoptimization` is off, so the test turns it off
// to see what the import itself keeps; Bun leaves the locales out as it is.
describe("bundle", () => {
  it("zod handler leaves out zod's locales", async () => {
    const result = (await build({
      configFile: false,
      logLevel: "silent",
      build: {
        write: false,
        minify: false,
        lib: {
          entry: path.resolve(__dirname, "../src/vendors/zod.ts"),
          formats: ["es"],
        },
        rollupOptions: {
          treeshake: { tryCatchDeoptimization: false },
          external: ["zod-to-json-schema"],
          output: { inlineDynamicImports: true },
        },
      },
    })) as Rollup.RollupOutput[];

    const modules = result
      .flatMap(({ output }) => output)
      .flatMap((file) =>
        file.type === "chunk"
          ? Object.entries(file.modules)
              .filter(([, module]) => module.renderedLength > 0)
              .map(([id]) => id)
          : [],
      );

    expect(modules.some((id) => id.includes("/v4/core/to-json-schema"))).toBe(
      true,
    );
    expect(
      modules
        .filter((id) => id.includes("/v4/locales/"))
        .map((id) => path.basename(id)),
    ).toEqual([]);
  });
});
