import { gameEventBus } from '../core/eventBus';

export interface ActiveBuff {
  id: string;
  label: string;
  stat: 'speed' | 'attack' | 'defense';
  multiplier: number;
  remainingSec: number;
}

export interface QuestProgress {
  questId: string;
  title: string;
  currentStep: number;
  totalSteps: number;
  completed: boolean;
  rewardDoubloons: number;
}

export interface PlayerMail {
  id: string;
  fromPlayerId: string;
  subject: string;
  attachedDoubloons: number;
  claimed: boolean;
}

/**
 * Classic MMORPG core functions: combat/HP, buffs, quest log, friends list, and player mail.
 */
export class MmorpgCoreSystems {
  public hp = 100;
  public maxHp = 100;
  public readonly buffs = new Map<string, ActiveBuff>();
  public readonly quests = new Map<string, QuestProgress>();
  public readonly friends = new Set<string>();
  public readonly mailbox: PlayerMail[] = [];

  applyDamage(amount: number): { hp: number; defeated: boolean } {
    this.hp = Math.max(0, this.hp - Math.max(0, amount));
    return { hp: this.hp, defeated: this.hp === 0 };
  }

  applyHeal(amount: number): number {
    this.hp = Math.min(this.maxHp, this.hp + Math.max(0, amount));
    return this.hp;
  }

  applyBuff(buff: ActiveBuff): void {
    this.buffs.set(buff.id, { ...buff });
  }

  tickBuffs(dt: number): void {
    for (const [id, buff] of this.buffs.entries()) {
      buff.remainingSec -= dt;
      if (buff.remainingSec <= 0) this.buffs.delete(id);
    }
  }

  acceptQuest(questId: string, title: string, totalSteps: number, rewardDoubloons: number): QuestProgress {
    const q: QuestProgress = {
      questId,
      title,
      currentStep: 0,
      totalSteps: Math.max(1, totalSteps),
      completed: false,
      rewardDoubloons,
    };
    this.quests.set(questId, q);
    return q;
  }

  advanceQuest(questId: string, steps = 1): QuestProgress | null {
    const q = this.quests.get(questId);
    if (!q || q.completed) return q ?? null;
    q.currentStep = Math.min(q.totalSteps, q.currentStep + steps);
    if (q.currentStep >= q.totalSteps) {
      q.completed = true;
      gameEventBus.emit('world:interact', {
        targetId: questId,
        kind: 'quest:completed',
        name: q.title,
      });
    }
    return q;
  }

  addFriend(playerId: string): boolean {
    if (this.friends.has(playerId)) return false;
    this.friends.add(playerId);
    return true;
  }

  sendMail(fromPlayerId: string, subject: string, attachedDoubloons = 0): PlayerMail {
    const mail: PlayerMail = {
      id: `mail_${Date.now()}_${this.mailbox.length}`,
      fromPlayerId,
      subject,
      attachedDoubloons,
      claimed: false,
    };
    this.mailbox.push(mail);
    return mail;
  }

  claimMail(mailId: string): number {
    const mail = this.mailbox.find((m) => m.id === mailId);
    if (!mail || mail.claimed) return 0;
    mail.claimed = true;
    return mail.attachedDoubloons;
  }
}
