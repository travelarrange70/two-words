import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TwoWordsPipeline,
  setTwoWordsPipelineEnabled,
} from '../src/pipeline/twoWordsPipeline.ts';
import { MapTwoWordsAdapter } from '../src/pipeline/adapters/mapTwoWordsAdapter.ts';
import { ARTwoWordsAdapter } from '../src/pipeline/adapters/arTwoWordsAdapter.ts';
import { PirateIdleAdapter } from '../src/pipeline/adapters/pirateIdleAdapter.ts';

test('TwoWordsPipeline emits TwoWordsPayload to all attached adapters', () => {
  setTwoWordsPipelineEnabled(true);

  let mapArgs = null;
  let arArgs = null;
  let idleArgs = null;

  const mapAdapter = new MapTwoWordsAdapter({
    applyTwoWordsFilter: (category, accentColor, spawnWeight) => {
      mapArgs = { category, accentColor, spawnWeight };
    },
  });
  const arAdapter = new ARTwoWordsAdapter({
    setThemeAccent: (accentColor, moodTags) => {
      arArgs = { accentColor, moodTags };
    },
  });
  const idleAdapter = new PirateIdleAdapter({
    applyIdleModifiers: (timerMultiplier, crewBonus) => {
      idleArgs = { timerMultiplier, crewBonus };
    },
  });

  mapAdapter.attach();
  arAdapter.attach();
  idleAdapter.attach();

  try {
    const pipeline = new TwoWordsPipeline();
    const payload = pipeline.process({
      word1: 'ocean',
      word2: 'sketch',
      lat: 37.8044,
      lng: -122.2712,
      activities: [
        { activity: 'Sketch tidepools along the harbor', score: 0.92, source: 'conceptnet' },
        { activity: 'Walk by the water with a notebook', score: 0.81, source: 'template' },
      ],
    });

    assert.ok(payload);
    assert.deepEqual(payload.words, ['ocean', 'sketch']);
    assert.equal(payload.theme.primaryCategory, 'maritime');
    assert.ok(mapArgs);
    assert.equal(mapArgs.category, 'maritime');
    assert.ok(arArgs);
    assert.equal(arArgs.accentColor, '#00bcd4');
    assert.ok(idleArgs);
    assert.ok(idleArgs.timerMultiplier < 1);
  } finally {
    mapAdapter.detach();
    arAdapter.detach();
    idleAdapter.detach();
  }
});

test('ENABLE_TWOWORDS_PIPELINE=false disables pipeline processing', () => {
  setTwoWordsPipelineEnabled(false);
  try {
    const pipeline = new TwoWordsPipeline();
    const payload = pipeline.process({
      word1: 'coffee',
      word2: 'walk',
      activities: [{ activity: 'Grab coffee and walk the block', score: 0.8, source: 'template' }],
    });
    assert.equal(payload, null);
  } finally {
    setTwoWordsPipelineEnabled(true);
  }
});
