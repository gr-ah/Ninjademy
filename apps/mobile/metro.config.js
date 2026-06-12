const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// Watch the entire monorepo so Metro can resolve packages/types and shared code.
config.watchFolders = [monorepoRoot];

// Prefer the workspace's own node_modules, fall back to the monorepo root.
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(monorepoRoot, "node_modules"),
];

// react-native is hoisted to the monorepo root, where react@19 (web) also
// lives. Hierarchical lookup would resolve the RN renderer's `react` import
// to v19 while app code gets the local v18 — a fatal ReactCurrentDispatcher
// crash at startup. Pin every `react` import to this workspace's copy.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === "react" || moduleName.startsWith("react/")) {
    return context.resolveRequest(
      { ...context, originModulePath: path.join(projectRoot, "package.json") },
      moduleName,
      platform
    );
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
