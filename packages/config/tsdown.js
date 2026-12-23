/** Build settings of a published tool package. The repository passes its own entries. */
export const toolBuild = {
  format: "esm",
  platform: "neutral",
  // oxc, from isolatedDeclarations: TypeScript 7.0 has no stable API for the build.
  dts: { generator: "oxc" },
  clean: true,
  fixedExtension: false,
  deps: { neverBundle: [/^node:/, /^react(-dom)?($|\/)/] },
};
