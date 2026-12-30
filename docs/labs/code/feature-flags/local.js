// Runs without Azure. The flags come from flags.json.
const { FeatureManager, ConfigurationObjectFeatureFlagProvider } = require('@microsoft/feature-management');
const { report } = require('./report');

const provider = new ConfigurationObjectFeatureFlagProvider(require('./flags.json'));
report(new FeatureManager(provider));
