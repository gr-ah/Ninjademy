const { withAndroidManifest, withDangerousMod } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

// Allows cleartext HTTP to localhost and the Android emulator host gateway
// (10.0.2.2). Production traffic always uses HTTPS via EXPO_PUBLIC_API_URL.
// adb reverse does NOT work for app processes on API 34 — SELinux blocks
// untrusted_app from connecting to adbd sockets; 10.0.2.2 is the correct path.
const NETWORK_SECURITY_CONFIG = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">localhost</domain>
    <domain includeSubdomains="false">10.0.2.2</domain>
  </domain-config>
</network-security-config>
`;

/** Writes res/xml/network_security_config.xml */
const withNetworkSecurityConfigFile = (config) =>
  withDangerousMod(config, [
    "android",
    async (cfg) => {
      const xmlDir = path.join(cfg.modRequest.platformProjectRoot, "app/src/main/res/xml");
      fs.mkdirSync(xmlDir, { recursive: true });
      fs.writeFileSync(path.join(xmlDir, "network_security_config.xml"), NETWORK_SECURITY_CONFIG);
      return cfg;
    },
  ]);

/** Adds android:networkSecurityConfig to the <application> element */
const withNetworkSecurityConfigManifest = (config) =>
  withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (app) {
      app.$["android:networkSecurityConfig"] = "@xml/network_security_config";
    }
    return cfg;
  });

module.exports = (config) =>
  withNetworkSecurityConfigManifest(withNetworkSecurityConfigFile(config));
