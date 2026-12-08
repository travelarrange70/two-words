/**
 * pirateBundleEntry.js
 * Consolidates Pirate state, engine, audio, and network layers for production bundle
 */
import './stateStore.js';
import './pirateAudio.js';
import './pirateState.js';
import './pirateEngine.js';
import * as arEntityEngine from './arEntityEngine.js';

if (typeof window !== 'undefined') {
  window.arEntityEngine = arEntityEngine;
}

console.log('[TwoWords-Pirate] Production pirate & AR entity bundle initialized.');

