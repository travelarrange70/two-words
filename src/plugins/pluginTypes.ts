import type { AbilityDefinition } from '../abilities/abilityTypes';
import type { EventBus } from '../core/eventBus';
import type { ActionCallback, ActionId } from '../input/inputRouter';

export interface PluginAPI {
  registerAbility: (def: AbilityDefinition) => void;
  unregisterAbility: (id: string) => void;
  onAction: (action: ActionId, cb: ActionCallback) => () => void;
  events: EventBus;
}

export interface TwoWordsPlugin {
  id: string;
  name: string;
  version: string;
  enabledByDefault?: boolean;
  onRegister: (api: PluginAPI) => void;
  onUnregister?: () => void;
}
