/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @format
 */

import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test';

const fs = require('node:fs');

const { collectResults } = require('../collectNightlyOutcomes');
const { FirebaseClient } = require('../firebaseUtils');

describe('collectResults', () => {
  beforeEach(() => {
    spyOn(console, 'log').mockImplementation(() => {});
    spyOn(console, 'error').mockImplementation(() => {});
    spyOn(FirebaseClient.prototype, 'storeResults').mockResolvedValue(undefined);
    spyOn(FirebaseClient.prototype, 'getLatestResults').mockResolvedValue({ results: null });
  });

  afterEach(() => {
    mock.restore();
  });

  test('returns failures after storing results so the workflow can fail', async () => {
    spyOn(fs, 'readdirSync').mockReturnValue(['test-android-outcome']);
    spyOn(fs, 'statSync').mockReturnValue({ isDirectory: () => false });
    spyOn(fs, 'readFileSync').mockReturnValue('test|failure|https://github.com/run');
    const results = await collectResults('', { '[android] test': 'https://github.com/job' });
    expect(results.failures).toHaveLength(1);
    expect(results.outcomes[0].runUrl).toBe('https://github.com/job');
    expect(FirebaseClient.prototype.storeResults).toHaveBeenCalled();
  });

  test('a Firebase error does not turn failed library tests into success', async () => {
    spyOn(fs, 'readdirSync').mockReturnValue(['test-android-outcome']);
    spyOn(fs, 'statSync').mockReturnValue({ isDirectory: () => false });
    spyOn(fs, 'readFileSync').mockReturnValue('test|failure|https://github.com/run');
    FirebaseClient.prototype.storeResults.mockRejectedValue(new Error('Firebase unavailable'));
    const results = await collectResults('', { '[android] test': 'https://github.com/job' });
    expect(results.failures).toHaveLength(1);
    expect(console.log).not.toHaveBeenCalledWith('✅ All tests passed!');
  });

  test('reads artifacts inside their download directories', async () => {
    spyOn(fs, 'readdirSync').mockReturnValue(['test-ios-outcome']);
    spyOn(fs, 'statSync').mockReturnValue({ isDirectory: () => true });
    spyOn(fs, 'readFileSync').mockReturnValue('test|success|https://github.com/run');
    const results = await collectResults('', {});
    expect(results.outcomes).toHaveLength(1);
    expect(results.failures).toHaveLength(0);
  });
});
