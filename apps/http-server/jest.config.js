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
  // Internal packages export raw TypeScript source, so map them to source.
  moduleNameMapper: {
    "^@repo/auth/(.*)$": "<rootDir>/../../packages/auth/src/$1.ts",
    "^@repo/database/client$": "<rootDir>/../../packages/database/src/index.ts",
    "^@repo/validation/(.*)$": "<rootDir>/../../packages/validation/src/$1.ts",
  },
  testTimeout: 5000,
};
