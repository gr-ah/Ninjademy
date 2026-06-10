/**
 * expo-modules-core ships "main": "src/index.ts" (TypeScript source) which is designed
 * for Metro bundler, not Node.js. When the Expo CLI evaluates config plugins in the
 * Node.js process it tries to ESM-import the package and gets ERR_UNKNOWN_FILE_EXTENSION.
 *
 * Fix: change `main` to the CJS stub (index.js = module.exports = null) so the
 * Node.js process gets a safe no-op, then add `react-native` pointing back to the
 * TypeScript source so Metro still bundles the real implementation
 * (Metro resolverMainFields = ['react-native', 'browser', 'main']).
 */
const fs = require("fs");
const path = require("path");

const PACKAGES = [
  {
    pkg: "expo-modules-core",
    nodeEntry: "index.js",
    metroEntry: "src/index.ts",
  },
];

for (const { pkg, nodeEntry, metroEntry } of PACKAGES) {
  const pkgJsonPath = path.join(
    __dirname,
    "..",
    "node_modules",
    pkg,
    "package.json"
  );
  try {
    const raw = fs.readFileSync(pkgJsonPath, "utf8");
    const json = JSON.parse(raw);
    let changed = false;

    if (json.main !== nodeEntry) {
      json.main = nodeEntry;
      changed = true;
    }
    if (!json["react-native"]) {
      json["react-native"] = metroEntry;
      changed = true;
    }

    if (changed) {
      fs.writeFileSync(pkgJsonPath, JSON.stringify(json, null, 2) + "\n");
      console.log(
        `patched ${pkg}: main=${nodeEntry}, react-native=${metroEntry}`
      );
    }
  } catch {
    // Package not installed yet — silently skip.
  }
}
