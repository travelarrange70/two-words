import type { AbilitySystem } from '../abilities/abilitySystem';
import { gameEventBus } from '../core/eventBus';
import type { InputRouter } from '../input/inputRouter';
import type { PluginAPI, TwoWordsPlugin } from './pluginTypes';

/**
 * Manages modular gameplay plugins with clean register/unregister boundaries.
 */
export class PluginManager {
  private readonly plugins = new Map<string, { plugin: TwoWordsPlugin; enabled: boolean }>();
  private readonly api: PluginAPI;

  constructor(abilitySystem: AbilitySystem, inputRouter: InputRouter) {
    this.api = {
      registerAbility: (def) => abilitySystem.registerAbility(def),
      unregisterAbility: (id) => abilitySystem.unregisterAbility(id),
      onAction: (action, cb) => inputRouter.onAction(action, cb),
      events: gameEventBus,
    };
  }

  register(plugin: TwoWordsPlugin): void {
    if (this.plugins.has(plugin.id)) {
      this.unregister(plugin.id);
    }
    const enabled = plugin.enabledByDefault ?? true;
    this.plugins.set(plugin.id, { plugin, enabled });
    if (enabled) {
      plugin.onRegister(this.api);
      gameEventBus.emit('plugin:registered', { pluginId: plugin.id, version: plugin.version });
    }
  }

  setEnabled(pluginId: string, enabled: boolean): boolean {
    const entry = this.plugins.get(pluginId);
    if (!entry || entry.enabled === enabled) return false;
    entry.enabled = enabled;
    if (enabled) {
      entry.plugin.onRegister(this.api);
      gameEventBus.emit('plugin:registered', {
        pluginId: entry.plugin.id,
        version: entry.plugin.version,
      });
    } else {
      entry.plugin.onUnregister?.();
      gameEventBus.emit('plugin:unregistered', { pluginId });
    }
    return true;
  }

  unregister(pluginId: string): boolean {
    const entry = this.plugins.get(pluginId);
    if (!entry) return false;
    if (entry.enabled) {
      entry.plugin.onUnregister?.();
      gameEventBus.emit('plugin:unregistered', { pluginId });
    }
    return this.plugins.delete(pluginId);
  }

  listPlugins(): Array<{ id: string; name: string; version: string; enabled: boolean }> {
    return Array.from(this.plugins.values()).map(({ plugin, enabled }) => ({
      id: plugin.id,
      name: plugin.name,
      version: plugin.version,
      enabled,
    }));
  }
}
