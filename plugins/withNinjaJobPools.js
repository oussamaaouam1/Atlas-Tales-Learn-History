// Limits how many C++ files Ninja compiles and links at once in every Android
// native subproject (Skia, Reanimated, Worklets, expo-modules-core, the app).
// Why: the free EAS Android worker (4 vCPU, 15.6 GB) froze or ran out of memory
// in four builds while several CMake builds ran Ninja at full width (backlog #177).
// AGP runs Ninja directly, so CMAKE_BUILD_PARALLEL_LEVEL has no effect; a CMake job
// pool does. The hook lives in settings.gradle (gradle.beforeProject), so it is
// registered before any project is evaluated: from the root build.gradle it was too
// late, because expo-root-project evaluates library projects early.
const { withSettingsGradle } = require('expo/config-plugins');

const MARKER = '// @atlas-ninja-job-pools';

/** Groovy appended to android/settings.gradle. */
function ninjaJobPoolsGradle(size) {
  return `
${MARKER}
gradle.beforeProject { project ->
  def atlasNinjaArgs = ["-DCMAKE_JOB_POOLS=atlas=${size}", "-DCMAKE_JOB_POOL_COMPILE=atlas", "-DCMAKE_JOB_POOL_LINK=atlas"]
  ["com.android.library", "com.android.application"].each { pluginId ->
    project.plugins.withId(pluginId) {
      project.androidComponents.finalizeDsl { ext ->
        ext.defaultConfig.externalNativeBuild.cmake.arguments(*atlasNinjaArgs)
      }
    }
  }
}
`;
}

/** Adds the job pool block once; returns the contents unchanged if it is already there. */
function addNinjaJobPools(contents, size) {
  if (contents.includes(MARKER)) return contents;
  return contents.trimEnd() + '\n' + ninjaJobPoolsGradle(size);
}

/** @type {import('expo/config-plugins').ConfigPlugin<{ size?: number } | void>} */
const withNinjaJobPools = (config, props) => {
  const size = (props && props.size) || 2;
  return withSettingsGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('withNinjaJobPools: android/settings.gradle is not Groovy; update the plugin.');
    }
    cfg.modResults.contents = addNinjaJobPools(cfg.modResults.contents, size);
    return cfg;
  });
};

module.exports = withNinjaJobPools;
module.exports.addNinjaJobPools = addNinjaJobPools;
