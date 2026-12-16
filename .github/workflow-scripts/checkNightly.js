/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @format
 */

const { execFileSync } = require('node:child_process');

async function checkNightly({
  github,
  core,
  publishedVersion,
  repository,
  shouldDeduplicate = false,
  now = new Date(),
  queryVersion = version =>
    execFileSync('npm', ['view', `react-native@${version}`, 'version'], { encoding: 'utf8', timeout: 60000 }).trim(),
  sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds)),
}) {
  const match = publishedVersion?.match(/^\d+\.\d+\.\d+-nightly-(\d{8})-[a-f0-9]+$/);
  if (publishedVersion && !match) {
    throw new Error(`Invalid published nightly version: ${publishedVersion}`);
  }
  const date = match?.[1] ?? now.toISOString().slice(0, 10).replaceAll('-', '');
  core.setOutput('date', date);
  core.setOutput('version', publishedVersion || 'unavailable');
  core.setOutput('ready', 'false');
  let publisherFailure;

  if (!publishedVersion) {
    const { data } = await github.rest.actions.listWorkflowRuns({
      owner: 'react',
      repo: 'react-native',
      workflow_id: 'publish-npm.yml',
      event: 'schedule',
      branch: 'main',
      created: `${now.toISOString().slice(0, 10)}T00:00:00Z..${now.toISOString()}`,
      per_page: 1,
    });
    const run = data.workflow_runs[0];
    if (!run && now.getUTCHours() >= 6) {
      throw new Error(`No nightly publication workflow has started for ${date}.`);
    }
    if (!run || run.status !== 'completed') {
      core.info('The nightly publisher has not finished yet; its publication event will start the tests.');
      return;
    }
    if (run.conclusion !== 'success') {
      publisherFailure = `Nightly publication failed: ${run.html_url}`;
    }
  }

  // npm may take a few minutes to expose a successful publication.
  for (let attempt = 0; attempt < 6; attempt++) {
    let version;
    try {
      version = queryVersion(publishedVersion || 'nightly');
      core.setOutput('version', version);
    } catch (error) {
      core.info(`Registry query failed: ${error.message}`);
    }
    if (version && (publishedVersion ? version === publishedVersion : version.includes(`-nightly-${date}-`))) {
      if (shouldDeduplicate) {
        const { data } = await github.rest.actions.listArtifactsForRepo({
          owner: repository.owner,
          repo: repository.repo,
          name: `tested-nightly-${version}`,
          per_page: 1,
        });
        if (data.artifacts.some(artifact => !artifact.expired)) {
          core.info(`Nightly was already tested: ${version}. Skipping this automatic test run.`);
          return;
        }
      }
      core.setOutput('ready', 'true');
      core.info(`Nightly is available: ${version}`);
      return;
    }
    if (attempt < 5) {
      await sleep(30000);
    }
  }
  throw new Error(publisherFailure || `No published React Native nightly was found for ${date}.`);
}

module.exports = { checkNightly };
