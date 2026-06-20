const { withInfoPlist } = require("@expo/config-plugins");

// Expo's "orientation: default" only writes Portrait for iPhone.
// Without PortraitUpsideDown, iOS snaps to landscape (90°) instead of
// continuing to upside-down (180°) when the device is flipped.
module.exports = function withOrientations(config) {
  return withInfoPlist(config, (config) => {
    config.modResults["UISupportedInterfaceOrientations"] = [
      "UIInterfaceOrientationPortrait",
      "UIInterfaceOrientationPortraitUpsideDown",
      "UIInterfaceOrientationLandscapeLeft",
      "UIInterfaceOrientationLandscapeRight",
    ];
    return config;
  });
};
