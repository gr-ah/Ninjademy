const { withPodfile } = require("@expo/config-plugins");

// fmt 11 uses consteval which Xcode 26's Clang rejects in non-constant contexts.
// This plugin injects a post_install hook that patches format-inl.h to replace
// FMT_STRING(s) with plain (s), bypassing the consteval path at compile time.
const FMT_PATCH = `
    # fmt 11 / Xcode 26 compatibility: replace FMT_STRING with plain string literals
    # to avoid consteval rejection by the newer Clang bundled with Xcode 26.
    fmt_inl = File.join(__dir__, "Pods", "fmt", "include", "fmt", "format-inl.h")
    if File.exist?(fmt_inl)
      FileUtils.chmod(0644, fmt_inl)
      content = File.read(fmt_inl)
      patched = content.gsub(/\\bFMT_STRING\\(([^)]+)\\)/, '(\\\\1)')
      File.write(fmt_inl, patched) if patched != content
    end
`;

module.exports = function withFmtPatch(config) {
  return withPodfile(config, (config) => {
    const podfile = config.modResults;
    // Only inject once — guard against double-application
    if (podfile.contents.includes("fmt 11 / Xcode 26 compatibility")) {
      return config;
    }
    // Insert just before the closing `end` of the post_install block
    config.modResults.contents = podfile.contents.replace(
      /(\s+end\s*\nend\s*$)/,
      `${FMT_PATCH}$1`
    );
    return config;
  });
};
