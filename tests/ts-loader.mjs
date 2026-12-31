// Resolve extensionless relative imports to their .ts source so Node's built-in
// type stripping can run the engine modules directly in tests (no build step).
// Only rewrites when a .ts file actually exists, so node_modules require() calls
// (e.g. ws's `./websocket`) fall through to Node's normal resolution.
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && !/\.[cm]?[jt]s$/.test(specifier)) {
      const tsUrl = new URL(`${specifier}.ts`, context.parentURL);
      if (existsSync(fileURLToPath(tsUrl))) return nextResolve(tsUrl.href, context);
    }
    return nextResolve(specifier, context);
  },
});