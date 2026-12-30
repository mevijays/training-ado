// Reads the flags from Azure App Configuration with your Entra identity.
const { load } = require('@azure/app-configuration-provider');
const { DefaultAzureCredential } = require('@azure/identity');
const { FeatureManager, ConfigurationMapFeatureFlagProvider } = require('@microsoft/feature-management');
const { report } = require('./report');

async function main() {
  const endpoint = process.env.APPCONFIG_ENDPOINT;
  if (!endpoint) throw new Error('Set APPCONFIG_ENDPOINT, for example https://<name>.azconfig.io');
  const config = await load(endpoint, new DefaultAzureCredential(), {
    featureFlagOptions: { enabled: true, selectors: [{ keyFilter: '*' }] },
  });
  await report(new FeatureManager(new ConfigurationMapFeatureFlagProvider(config)));
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
