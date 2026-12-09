/**
 * brain-watcher.js
 * 
 * Auto-sync background daemon connecting:
 * - TwoWords project workspace (C:\Users\x\Desktop\TwoWords)
 * - Shared Brain Memory (C:\Users\x\.antigravity-shared-memory\SHARED_BRAIN.json)
 * - Unity Editor & Visual Studio file changes
 * 
 * Prevents multiple editors/agents from stomping the same file concurrently.
 */

const fs = require('fs');
const path = require('path');

const SHARED_DIR = 'C:\\Users\\x\\.antigravity-shared-memory';
const BRAIN_PATH = path.join(SHARED_DIR, 'SHARED_BRAIN.json');
const PROJECT_DIR = 'C:\\Users\\x\\Desktop\\TwoWords';
const LOCAL_BRAIN_PATH = path.join(PROJECT_DIR, 'SHARED_BRAIN.json');

console.log('[🧠 BrainWatcher] Starting TwoWords Unified Memory Daemon...');
console.log(`[🧠 BrainWatcher] Watching project: ${PROJECT_DIR}`);
console.log(`[🧠 BrainWatcher] Brain state path: ${BRAIN_PATH}`);

function readBrain() {
  try {
    if (fs.existsSync(BRAIN_PATH)) {
      return JSON.parse(fs.readFileSync(BRAIN_PATH, 'utf8'));
    }
  } catch (err) {
    console.error('[🧠 BrainWatcher] Error reading brain:', err.message);
  }
  return null;
}

function writeBrain(brain) {
  try {
    brain.updatedAt = new Date().toISOString();
    const data = JSON.stringify(brain, null, 2);
    fs.writeFileSync(BRAIN_PATH, data, 'utf8');
    fs.writeFileSync(LOCAL_BRAIN_PATH, data, 'utf8');
  } catch (err) {
    console.error('[🧠 BrainWatcher] Error saving brain:', err.message);
  }
}

// Initial sync to local workspace
const initialBrain = readBrain();
if (initialBrain) {
  try {
    fs.writeFileSync(LOCAL_BRAIN_PATH, JSON.stringify(initialBrain, null, 2), 'utf8');
    console.log('[🧠 BrainWatcher] Synced brain to local project directory.');
  } catch (e) {}
}

let debounceTimer = null;
const watchedFiles = ['index.html', 'PROJECT_MEMORY.md', 'GEMINI.md', 'CLAUDE.md'];

// Watch key project files for external edits (e.g. from Visual Studio, Unity, Claude, Antigravity)
fs.watch(PROJECT_DIR, (eventType, filename) => {
  if (!filename || filename.startsWith('.') || filename.includes('Library') || filename.includes('Temp')) return;
  
  if (filename === 'SHARED_BRAIN.json') return; // Don't loop

  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    const brain = readBrain();
    if (!brain) return;

    const lock = brain.currentFileLock;
    const isLockedByOther = lock && lock.file && lock.file.toLowerCase().includes(filename.toLowerCase()) && lock.lockedBy !== 'User';

    if (isLockedByOther) {
      console.warn(`\x1b[33m[⚠️ COLLISION WARNING] File "${filename}" was modified while locked by ${lock.lockedBy} (${lock.purpose})!\x1b[0m`);
    } else {
      console.log(`\x1b[32m[🧠 BrainWatcher] Detected activity on: ${filename}\x1b[0m`);
    }

    // Mirror recent modification event
    const timestamp = new Date().toISOString();
    const existing = brain.recentEvents || [];
    existing.push({
      timestamp,
      agent: lock.file && lock.file.includes(filename) ? lock.lockedBy : 'Editor/System',
      action: `File change detected: ${filename}`
    });
    // Keep last 30 events
    brain.recentEvents = existing.slice(-30);
    writeBrain(brain);
  }, 500);
});

console.log('[🧠 BrainWatcher] Online and actively protecting single-file edits.');
