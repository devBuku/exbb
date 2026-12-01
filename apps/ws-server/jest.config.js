/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: "node",
  setupFiles: ["<rootDir>/test/setup-env.js"],
  testMatch: ["<rootDir>/src/**/*.test.ts"],
  transform: {
    "^.+\\.[jt]sx?$": [
      "@swc/jest",
      {
        jsc: {
          parser: { syntax: "typescript" },
          target: "es2022",
        },
        module: { type: "commonjs" },
      },
    ],
  },
  // cookie v2 is published as ESM; let SWC turn just that package into CJS.
  transformIgnorePatterns: ["/node_modules/(?!cookie/)"],
  // Internal packages export raw TypeScript source, so map them to source.
  moduleNameMapper: {
    "^@repo/auth/(.*)$": "<rootDir>/../../packages/auth/src/$1.ts",
    "^@repo/database/client$": "<rootDir>/../../packages/database/src/index.ts",
  },
  testTimeout: 5000,
};
