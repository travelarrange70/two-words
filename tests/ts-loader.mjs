// Resolve extensionless relative imports to their .ts source so Node's built-in
// type stripping can run the engine modules directly in tests (no build step).
// Only rewrites when a .ts file actually exists, so node_modules require() calls
// (e.g. ws's `./websocket`) fall through to Node's normal resolution.
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.')) {
      const url = new URL(specifier, context.parentURL);
      if (existsSync(fileURLToPath(url))) return nextResolve(url.href, context);
      // Compiled-style .js/.jsx/.mjs specifiers pointing at TypeScript sources
      // (adapters import '../twoWordsPipeline.js', but the source is .ts).
      if (/\.[cm]?[jt]sx?$/.test(specifier)) {
        const tsUrl = new URL(specifier.replace(/\.[cm]?[jt]sx?$/, '.ts'), context.parentURL);
        if (existsSync(fileURLToPath(tsUrl))) return nextResolve(tsUrl.href, context);
      } else {
        const tsUrl = new URL(`${specifier}.ts`, context.parentURL);
        if (existsSync(fileURLToPath(tsUrl))) return nextResolve(tsUrl.href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});