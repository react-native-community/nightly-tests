/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @format
 */

import { describe, expect, mock, test } from 'bun:test';

const { checkNightly } = require('../checkNightly');
const version = '0.90.0-nightly-20261216-40af4d8b1';

function setup(run) {
  return {
    github: {
      rest: { actions: { listWorkflowRuns: mock(async () => ({ data: { workflow_runs: run ? [run] : [] } })) } },
    },
    core: { setOutput: mock(), info: mock() },
    now: new Date('2026-12-16T00:16:58Z'),
    queryVersion: mock(() => version),
    sleep: mock(async () => {}),
  };
}

describe('nightly publication coordination', () => {
  test('the December 16 early schedule does not report a missing nightly', async () => {
    const args = setup();
    await checkNightly(args);
    expect(args.queryVersion).not.toHaveBeenCalled();
    expect(args.core.setOutput).not.toHaveBeenCalledWith('ready', 'true');
  });

  test('waits for an in-progress publisher even when yesterday is still the nightly tag', async () => {
    const args = setup({ status: 'in_progress' });
    args.now = new Date('2026-12-16T06:15:00Z');
    await checkNightly(args);
    expect(args.queryVersion).not.toHaveBeenCalled();
  });

  test('reports a publisher failure', async () => {
    const args = setup({ status: 'completed', conclusion: 'failure', html_url: 'https://github.com/publish/run' });
    args.queryVersion.mockImplementation(() => '0.90.0-nightly-20261214-843ba9889');
    await expect(checkNightly(args)).rejects.toThrow('https://github.com/publish/run');
  });

  test('the fallback tests an available package if a post-publish dispatch failed', async () => {
    const args = setup({ status: 'completed', conclusion: 'failure' });
    await checkNightly(args);
    expect(args.core.setOutput).toHaveBeenCalledWith('ready', 'true');
  });

  test('reports a publisher that never started by the fallback deadline', async () => {
    const args = setup();
    args.now = new Date('2026-12-16T06:15:00Z');
    await expect(checkNightly(args)).rejects.toThrow('No nightly publication workflow has started');
  });

  test('a publication event pins the exact version even if received after midnight', async () => {
    const args = setup();
    args.publishedVersion = version;
    args.now = new Date('2026-12-17T00:01:00Z');
    await checkNightly(args);
    expect(args.github.rest.actions.listWorkflowRuns).not.toHaveBeenCalled();
    expect(args.queryVersion).toHaveBeenCalledWith(version);
    expect(args.core.setOutput).toHaveBeenCalledWith('date', '20261216');
    expect(args.core.setOutput).toHaveBeenCalledWith('ready', 'true');
  });

  test('retries npm visibility after successful publication', async () => {
    const args = setup({ status: 'completed', conclusion: 'success' });
    args.queryVersion.mockImplementationOnce(() => '0.90.0-nightly-20261214-843ba9889');
    await checkNightly(args);
    expect(args.sleep).toHaveBeenCalledTimes(1);
    expect(args.core.setOutput).toHaveBeenCalledWith('ready', 'true');
  });

  test('fails if the registry never exposes the published package', async () => {
    const args = setup();
    args.publishedVersion = version;
    args.queryVersion.mockImplementation(() => {
      throw new Error('Registry unavailable');
    });
    await expect(checkNightly(args)).rejects.toThrow('No published React Native nightly');
    expect(args.queryVersion).toHaveBeenCalledTimes(6);
    expect(args.core.setOutput).not.toHaveBeenCalledWith('ready', 'true');
  });

  test('rejects malformed dispatch versions before invoking npm', async () => {
    const args = setup();
    args.publishedVersion = '--registry=https://example.com';
    await expect(checkNightly(args)).rejects.toThrow('Invalid published nightly version');
    expect(args.queryVersion).not.toHaveBeenCalled();
  });
});
