import { describeVersion } from '../../src/version/describeVersion';

describe('describeVersion', () => {
  const build = { isEnabled: true, runtimeVersion: '721c525cef09e87fd3b1ebd4762ca1b3a22b5028', channel: 'preview' };

  it('names the build and the update running on it', () => {
    expect(describeVersion({ ...build, isEmbeddedLaunch: false, createdAt: new Date(2026, 10, 27, 14, 5) })).toEqual({
      build: '721c525 (preview)',
      running: 'Update of 27 Nov, 14:05',
    });
  });

  it('says when no update has been applied yet, or updates are off', () => {
    expect(describeVersion({ ...build, isEmbeddedLaunch: true, createdAt: null }).running).toBe('As installed (no update yet)');
    expect(describeVersion({ ...build, isEnabled: false, isEmbeddedLaunch: true, createdAt: null }).running).toBe('Updates are off in this build');
  });
});
