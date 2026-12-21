import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

const contractVersion = "2.0.0";
const jar = join(
  homedir(),
  `.m2/repository/com/gx/gx-lib-api-account/${contractVersion}/gx-lib-api-account-${contractVersion}.jar`,
);
if (!existsSync(jar)) {
  throw new Error(`Contract artifact not found: ${jar}`);
}

const tempDir = resolve(`/tmp/gx-bank-ui-openapi-${contractVersion}`);
rmSync(tempDir, { recursive: true, force: true });
mkdirSync(tempDir, { recursive: true });
execFileSync("jar", ["xf", jar, "openapi"], {
  cwd: tempDir,
  stdio: "inherit",
});

const spec = join(tempDir, "openapi/gx-api-account.yaml");
if (!existsSync(spec))
  throw new Error(`Contract OpenAPI resource missing: ${spec}`);

const output = resolve("src/api/generated");
rmSync(output, { recursive: true, force: true });
mkdirSync(dirname(output), { recursive: true });
execFileSync(
  "./node_modules/.bin/openapi-generator-cli",
  [
    "generate",
    "-g",
    "typescript-axios",
    "-i",
    spec,
    "-o",
    output,
    "--additional-properties",
    "npmName=gx-api-account,apiPackage=api,modelPackage=models,withSeparateModelsAndApi=true,supportsES6=true",
  ],
  { cwd: process.cwd(), stdio: "inherit" },
);
