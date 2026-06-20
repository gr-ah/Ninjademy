const { withInfoPlist } = require("@expo/config-plugins");

// Expo's "orientation: default" only writes Portrait for iPhone.
// This plugin adds landscape entries so the device can actually rotate.
module.exports = function withOrientations(config) {
  return withInfoPlist(config, (config) => {
    config.modResults["UISupportedInterfaceOrientations"] = [
      "UIInterfaceOrientationPortrait",
      "UIInterfaceOrientationLandscapeLeft",
      "UIInterfaceOrientationLandscapeRight",
    ];
    return config;
  });
};
