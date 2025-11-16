import {
  CARD_LIBRARY,
  INITIAL_DECK,
  PROLOGUE_IDS,
  RANDOM_EVENT_IDS,
  STORYLINE_IDS,
  STORYLINE_INTRO,
} from '../data/cards.js';
import { POLICIES, COMBO_RULES, TURN_EVENT_LIBRARY } from '../data/systems.js';
import { DESTINY_EVENTS, DESTINY_INTERVAL } from '../data/destiny.js';
import { FACTIONS, FACTION_IMPACT } from '../data/factions.js';
import { FOREIGN_KINGDOMS, DIPLOMACY_EVENTS } from '../data/diplomacy.js';
import { LEGACY_KEY, LEGACY_UNLOCKS, DEFAULT_LEGACY } from '../data/legacy.js';
import { INITIAL_CHARACTERS, CHARACTER_POOL } from '../data/characters.js';
import { TECH_TREE } from '../data/tech.js';
import { REGIONS } from '../data/regions.js';
import { DEFAULT_STAT_VALUE, STAT_KEYS, STAT_LOOKUP } from './constants.js';

const BASE_FOOD_CONSUMPTION = 6;
const START_EVENT_CHANCE = 0.45;
const DESTINY_CHANCE = 1; // guaranteed at interval
const DIPLOMACY_INTERVAL = 4;
const RECRUIT_INTERVAL = 3;
const RECRUIT_CHANCE = 0.5;
const DEFAULT_RULER_STATS = {
  martial: 55,
  intellect: 55,
  politics: 55,
  charisma: 55,
};
const TACTIC_BONUS = {
  frontal: 5,
  flanking: 10,
  fire: 8,
  balanced: 6,
};

// 将数值限制在给定范围，用于避免属性溢出
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export default class GameEngine {
  constructor(randomSource = Math.random) {
    this.randomSource = randomSource;
    this.reset();
  }

  // 重置所有游戏状态，重新开始一轮国运
  reset() {
    this.legacy = this._loadLegacy();
    this.stats = STAT_KEYS.reduce((acc, key) => {
      acc[key] = DEFAULT_STAT_VALUE;
      return acc;
    }, {});
    this.statPeaks = STAT_KEYS.reduce((acc, key) => {
      acc[key] = DEFAULT_STAT_VALUE;
      return acc;
    }, {});
    this._applyLegacyBonus();
    this.history = [];
    const alwaysUnlocked = new Set([...STORYLINE_IDS, ...RANDOM_EVENT_IDS, ...STORYLINE_INTRO]);
    this.unlocked = new Set([...INITIAL_DECK, ...alwaysUnlocked]);
    this.deck = [...INITIAL_DECK];
    this.turn = 1;
    this.gameOverReason = null;
    this.flags = new Set();
    const initialPrologue = this._pickInitialPrologue();
    const remaining = STORYLINE_INTRO.filter((id) => id !== initialPrologue);
    this.storylineQueue = [initialPrologue, ...remaining];
    this.randomCooldown = 0;
    this.recentCards = [];
    this.lastRandomId = null;
    this.effects = [];
    this.policies = new Set();
    this.comboCounters = {};
    this.pendingStartEvent = null;
    this.lastStartEventId = null;
    this.eventQueue = [];
    this.decisionLog = [];
    this.delayedQueue = [];
    this.destinyCounter = 0;
    this.diplomacyCounter = 0;
    this.recruitCounter = 0;
    this.factionSupport = this._initFactions();
    this.foreignRelations = this._initForeignRelations();
    this.prayerTokens = 0;
    this.deferDiplomacyAttachment = false;
    this.characters = INITIAL_CHARACTERS.map((char) => ({
      ...char,
      attributes: { ...(char.attributes || {}) },
      traits: [...(char.traits || [])],
      morale: char.morale || 70,
      assignment: '待命',
      fatigue: 0,
      status: 'idle',
    }));
    this.recruitPool = CHARACTER_POOL.map((char) => ({
      ...char,
      attributes: { ...(char.attributes || {}) },
      traits: [...(char.traits || [])],
      morale: char.morale || 60,
      assignment: '待命',
      fatigue: 0,
      status: 'pool',
    }));
    this.ruler = { ...DEFAULT_RULER_STATS };
    this.techState = this._initTechState();
    this.regionStates = this._initRegionStates();
    this.overrideCard = null;
    this.activeSpecialMeta = null;
    this.currentCardId = null;
    this._startNewTurn({ initial: true });
    this.currentCardId = this._pickNextCard();
  }

  get currentCard() {
    if (this.overrideCard) {
      return this.overrideCard;
    }
    return CARD_LIBRARY[this.currentCardId];
  }

  isGameOver() {
    return Boolean(this.gameOverReason);
  }

  // 根据左右决策更新属性，返回当下的事件或结局
  choose(direction) {
    if (this.isGameOver()) {
      return { type: 'locked' };
    }

    const card = this.currentCard;
    const option = card && card[direction];
    if (!card || !option) {
      throw new Error(`无法执行${direction}决策：没有对应的卡牌选项`);
    }

    if (this.activeSpecialMeta) {
      this._resolveSpecialOption(option);
    }

    this._applyEffects(option.effects || {});
    this._applyFactionAutoShift(option.effects || {});
    this._applyStatusEffects(option.statusEffects || []);
    this._applyFlags(option);
    this._applyPolicies(option);
    this._applyFactionImpact(option);
    this._handleCombos(option);
    this._scheduleDelayed(option);
    this._handleMiracle(option);
    this._applyTechProgress(option.techProgress);
    this._applyCharacterEffects(option.characterEffects);
    this._applyRulerGrowth(option.rulerGrowth);
    this._handleBattle(option.battle);
    this._applyDiplomacyAttachment(option.diplomacy);
    this._handleLoyaltyCheck(option.loyaltyCheck);
    this._handleRecruit(option);
    this._applyRegionImpact(option.regionImpact);

    this.history.unshift({
      turn: this.turn,
      cardId: card.id,
      cardTitle: card.title,
      decision: direction,
      optionLabel: option.label,
      snapshot: { ...this.stats },
    });
    this.decisionLog.push({
      turn: this.turn,
      cardId: card.id,
      option: direction,
    });

    if (option.unlocks) {
      option.unlocks.forEach((id) => this._unlockCard(id));
    }

    const turnResult = option.ending || this._detectStatEnding(card.id);
    if (turnResult) {
      this.gameOverReason = turnResult;
      this._finalizeLegacy();
      return { type: 'gameOver', ending: turnResult };
    }

    this.turn += 1;
    this._startNewTurn();
    if (this.gameOverReason) {
      this._finalizeLegacy();
      return { type: 'gameOver', ending: this.gameOverReason };
    }

    if (this.overrideCard) {
      this.overrideCard = null;
    }

    this.currentCardId = this._pickNextCard(option.next, card);

    return { type: 'continue', card: this.currentCard };
  }

  // 按照卡牌效果调整属性
  _applyEffects(effects) {
    STAT_KEYS.forEach((key) => {
      const delta = effects[key] || 0;
      this.stats[key] = clamp(this.stats[key] + delta, 0, 100);
      if (this.statPeaks && typeof this.statPeaks[key] === 'number') {
        this.statPeaks[key] = Math.max(this.statPeaks[key], this.stats[key]);
      }
    });
  }

  _applyStatusEffects(effects) {
    if (!effects || !effects.length) {
      return;
    }
    effects.forEach((effect) => {
      const withRuntime = { ...effect, remaining: effect.duration || 1 };
      this.effects.push(withRuntime);
    });
  }

  _applyPolicies(option) {
    if (!option) {
      return;
    }
    if (option.policySet) {
      this.policies.add(option.policySet);
    }
    if (option.policyUnset) {
      this.policies.delete(option.policyUnset);
    }
    if (option.policyClear) {
      this.policies.clear();
    }
  }

  _handleCombos(option) {
    const tags = option.comboTags || [];
    COMBO_RULES.forEach((rule) => {
      if (!this.comboCounters[rule.tag]) {
        this.comboCounters[rule.tag] = 0;
      }
      if (tags.includes(rule.tag)) {
        this.comboCounters[rule.tag] += 1;
      } else {
        this.comboCounters[rule.tag] = 0;
      }
      if (this.comboCounters[rule.tag] >= rule.threshold) {
        this.comboCounters[rule.tag] = 0;
        if (rule.rewardEffects) {
          this._applyEffects(rule.rewardEffects);
        }
        if (rule.statusEffects) {
          this._applyStatusEffects(rule.statusEffects);
        }
        this._queueTurnNotification({
          title: rule.label,
          description: `${rule.label}触发，获得组合加成。`,
          tag: '组合',
        });
      }
    });
  }

  _startNewTurn({ initial = false } = {}) {
    this.pendingStartEvent = this.eventQueue.length > 0 ? this.eventQueue.shift() : null;
    this._tickStatusEffects();
    this._applyPolicyPerTurn();
    if (!initial) {
      this._applyTurnUpkeep();
    }

    if (!this.pendingStartEvent) {
      const startEvent = this._maybeTriggerStartEvent();
      if (startEvent) {
        this.pendingStartEvent = startEvent;
      }
    }

    const upkeepEnding = this._detectStatEnding('turn_upkeep');
    if (upkeepEnding && !this.gameOverReason) {
      this.gameOverReason = upkeepEnding;
      this._finalizeLegacy();
      return;
    }

    this._processDelayedTriggers();
    this._checkFactionThresholds();

    this.destinyCounter += 1;
    this.diplomacyCounter += 1;
    this.recruitCounter += 1;
    if (this.destinyCounter % DESTINY_INTERVAL === 0) {
      this._triggerDestinyEvent();
    }
    if (this.diplomacyCounter % DIPLOMACY_INTERVAL === 0) {
      this._triggerDiplomacyEvent();
    }
    if (this.recruitCounter % RECRUIT_INTERVAL === 0) {
      this._maybeTriggerRecruitment();
    }
  }

  _queueTurnNotification(event) {
    if (!event) {
      return;
    }
    this.eventQueue.push(event);
  }

  _tickStatusEffects() {
    if (!this.effects.length) {
      return;
    }
    const next = [];
    this.effects.forEach((effect) => {
      if (effect.perTurn) {
        this._applyEffects(effect.perTurn);
      }
      effect.remaining -= 1;
      if (effect.remaining > 0 || effect.remaining === -1) {
        next.push(effect);
      }
    });
    this.effects = next;
  }

  _applyPolicyPerTurn() {
    this.policies.forEach((policyId) => {
      const policy = POLICIES[policyId];
      if (policy && policy.perTurnModifiers) {
        this._applyEffects(policy.perTurnModifiers);
      }
    });
  }

  _applyTurnUpkeep() {
    const consumption = this._getFoodConsumption();
    this.stats.food = clamp(this.stats.food - consumption, 0, 100);
    if (this.stats.food === 0) {
      this._applyEffects({ people: -6, army: -6 });
    }
  }

  _getFoodConsumption() {
    let modifier = 0;
    this.policies.forEach((policyId) => {
      const policy = POLICIES[policyId];
      if (policy && policy.foodConsumptionModifier) {
        modifier += policy.foodConsumptionModifier;
      }
    });
    return Math.max(2, BASE_FOOD_CONSUMPTION + modifier);
  }

  _maybeTriggerStartEvent() {
    const available = TURN_EVENT_LIBRARY.filter((event) => this._isEventAvailable(event));
    if (!available.length) {
      return null;
    }
    if (this.randomSource() > START_EVENT_CHANCE) {
      return null;
    }
    const totalWeight = available.reduce((sum, event) => sum + (event.weight || 1), 0);
    let target = this.randomSource() * totalWeight;
    const picked =
      available.find((event) => {
        target -= event.weight || 1;
        return target <= 0;
      }) || available[0];

    if (!picked) {
      return null;
    }

    this.lastStartEventId = picked.id;
    if (picked.effects) {
      this._applyEffects(picked.effects);
    }
    if (picked.statusEffects) {
      this._applyStatusEffects(picked.statusEffects);
    }
    if (picked.flagsSet) {
      picked.flagsSet.forEach((flag) => this.flags.add(flag));
    }
    if (picked.flagsUnset) {
      picked.flagsUnset.forEach((flag) => this.flags.delete(flag));
    }

    return {
      title: picked.title,
      description: picked.description,
      tag: picked.tag || '事件',
    };
  }

  _isEventAvailable(event) {
    if (event.requiresFlags && event.requiresFlags.some((flag) => !this.flags.has(flag))) {
      return false;
    }
    if (event.forbidFlags && event.forbidFlags.some((flag) => this.flags.has(flag))) {
      return false;
    }
    if (this.lastStartEventId && event.id === this.lastStartEventId) {
      return false;
    }
    return true;
  }

  // 任意属性到达上限/下限时生成结局描述
  _detectStatEnding(sourceCardId) {
    const brokeStat = STAT_KEYS.find((key) => this.stats[key] <= 0 || this.stats[key] >= 100);
    if (!brokeStat) {
      return null;
    }

    const statInfo = STAT_LOOKUP[brokeStat];
    const overHigh = this.stats[brokeStat] >= 100;
    const description = overHigh ? statInfo.highEnding : statInfo.lowEnding;

    return {
      title: `${statInfo.label}失衡`,
      description,
      stat: brokeStat,
      threshold: overHigh ? 'high' : 'low',
      sourceCardId,
      tag: overHigh ? '过盛' : '枯竭',
    };
  }

  // 记录解锁的卡牌，加入抽牌池
  _unlockCard(id) {
    if (!CARD_LIBRARY[id]) {
      return;
    }

    if (!this.unlocked.has(id)) {
      this.unlocked.add(id);
      this.deck.push(id);
    }
  }

  // 根据条件挑选下一张可用卡牌
  _pickNextCard(preferredId, previousCard) {
    if (preferredId && this._canUseCard(preferredId)) {
      this._registerRecentCard(preferredId);
      return preferredId;
    }

    const storyCard = this._dequeueStoryCard();
    if (storyCard) {
      return storyCard;
    }

    const randomCard = this._maybeTriggerRandomEvent();
    if (randomCard) {
      return randomCard;
    }

    const available = this.deck
      .filter((id) => this._canUseCard(id) && id !== this.currentCardId)
      .filter((id) => !this.recentCards.includes(id));

    if (available.length === 0) {
      const fallback = Object.keys(CARD_LIBRARY).find((id) => this._canUseCard(id));
      return fallback || INITIAL_DECK[0];
    }

    const contextualWeights = available.map((id) => ({
      id,
      weight: this._getContextualWeight(id, previousCard),
    }));
    const totalWeight = contextualWeights.reduce((sum, it) => sum + it.weight, 0);
    let target = this.randomSource() * totalWeight;
    const selected =
      contextualWeights.find((item) => {
        target -= item.weight;
        return target <= 0;
      }) || available[0];
    this._registerRecentCard(selected.id || selected);
    return selected.id || selected;
  }

  // 判断当前属性是否满足卡牌的触发条件
  _canUseCard(id) {
    const card = CARD_LIBRARY[id];
    if (!card) {
      return false;
    }

    if (!this.unlocked.has(id)) {
      return false;
    }

    if (card.requiresFlags && card.requiresFlags.some((flag) => !this.flags.has(flag))) {
      return false;
    }

    if (card.forbidFlags && card.forbidFlags.some((flag) => this.flags.has(flag))) {
      return false;
    }

    if (card.minTurn && this.turn < card.minTurn) {
      return false;
    }

    if (card.maxTurn && this.turn > card.maxTurn) {
      return false;
    }

    if (typeof card.requires === 'function') {
      try {
        return card.requires({ ...this.stats }, [...this.history]);
      } catch (err) {
        return false;
      }
    }

    return true;
  }

  _getContextualWeight(id, previousCard) {
    const card = CARD_LIBRARY[id];
    if (!card) {
      return 0.2;
    }
    let weight = card.weight || 1;
    if (card.randomWeight) {
      weight += card.randomWeight * 0.5;
    }
    if (card.priorityFlags && card.priorityFlags.some((flag) => this.flags.has(flag))) {
      weight += 0.8;
    }
    if (card.forbidFlags && card.forbidFlags.some((flag) => this.flags.has(flag))) {
      weight -= 1;
    }
    if (card.preferPolicies && card.preferPolicies.some((policy) => this.policies.has(policy))) {
      weight += 0.6;
    }
    if (card.requiresFlags && card.requiresFlags.some((flag) => this.flags.has(flag))) {
      weight += 0.5;
    }
    if (card.category === 'story') {
      weight += 1.2;
    }
    if (previousCard && previousCard.category === 'story' && card.category === 'story') {
      weight += 0.4;
    }
    if (card.category === 'character' && card.requiresFlags?.some((flag) => this.flags.has(flag))) {
      weight += 0.8;
    }
    if (card.category === 'character' && this.characters.length >= 4) {
      weight -= 1;
    }
    if (card.category === 'domestic') {
      weight += this._resourcePressureWeight();
    }
    return Math.max(weight, 0.2);
  }

  hasPendingStartEvent() {
    return Boolean(this.pendingStartEvent);
  }

  getStartEvent() {
    return this.pendingStartEvent;
  }

  resolveStartEvent() {
    this.pendingStartEvent = null;
    if (this.eventQueue.length > 0) {
      this.pendingStartEvent = this.eventQueue.shift();
    }
  }

  getActivePolicies() {
    return [...this.policies]
      .map((id) => POLICIES[id])
      .filter(Boolean)
      .map((policy) => ({ id: policy.id, name: policy.name, description: policy.description }));
  }

  getActiveEffects() {
    return this.effects.map((effect) => ({
      id: effect.id,
      label: effect.label || effect.id,
      remaining: effect.remaining,
    }));
  }

  _applyFlags(option) {
    if (!option) {
      return;
    }
    if (option.flagsSet) {
      option.flagsSet.forEach((flag) => this.flags.add(flag));
    }
    if (option.flagsUnset) {
      option.flagsUnset.forEach((flag) => this.flags.delete(flag));
    }
    if (option.storyline) {
      this._enqueueStoryline(option.storyline);
    }
  }

  _enqueueStoryline(storyline) {
    const queue = Array.isArray(storyline) ? storyline : [storyline];
    queue.forEach((id) => {
      if (CARD_LIBRARY[id]) {
        this.storylineQueue.push(id);
      }
    });
  }

  _dequeueStoryCard() {
    while (this.storylineQueue.length > 0) {
      const nextId = this.storylineQueue.shift();
      if (this._canUseCard(nextId)) {
        return nextId;
      }
    }
    return null;
  }

  _maybeTriggerRandomEvent() {
    if (!RANDOM_EVENT_IDS.length || this.turn < 3) {
      return null;
    }

    if (this.randomCooldown > 0) {
      this.randomCooldown -= 1;
      return null;
    }

    const chance = 0.45;
    if (this.randomSource() > chance) {
      return null;
    }

    const available = RANDOM_EVENT_IDS.filter((id) => this._canUseCard(id) && id !== this.lastRandomId);
    if (!available.length) {
      return null;
    }

    const totalWeight = available.reduce((sum, id) => sum + this._getCardWeight(id), 0);
    let target = this.randomSource() * totalWeight;
    const picked = available.find((id) => {
      target -= this._getContextualWeight(id);
      return target <= 0;
    });

    if (picked) {
      this.randomCooldown = 1;
      this.lastRandomId = picked;
    }

    return picked || null;
  }

  _initFactions() {
    const support = {};
    FACTIONS.forEach((faction) => {
      support[faction.id] = faction.base || 60;
    });
    return support;
  }

  _initForeignRelations() {
    const relations = {};
    FOREIGN_KINGDOMS.forEach((kingdom) => {
      relations[kingdom.id] = kingdom.baseRelation || 50;
    });
    return relations;
  }

  _initTechState() {
    const state = {};
    Object.keys(TECH_TREE).forEach((branchKey) => {
      const branch = TECH_TREE[branchKey];
      state[branchKey] = {
        nodes: branch.nodes.reduce((acc, node) => {
          acc[node.id] = { progress: 0, unlocked: false };
          return acc;
        }, {}),
      };
    });
    return state;
  }

  _initRegionStates() {
    const states = {};
    REGIONS.forEach((region) => {
      states[region.id] = {
        prosperity: 55,
        control: 55,
        unrest: 20,
      };
    });
    return states;
  }

  _applyFactionAutoShift(effects = {}) {
    FACTIONS.forEach((faction) => {
      let delta = 0;
      (faction.preferredStats || []).forEach((key) => {
        if ((effects[key] || 0) > 0) {
          delta += 1;
        }
      });
      (faction.dislikedStats || []).forEach((key) => {
        if ((effects[key] || 0) > 0) {
          delta -= 1;
        }
      });
      if (delta !== 0) {
        this.factionSupport[faction.id] = clamp((this.factionSupport[faction.id] || 60) + delta, 0, 100);
      }
    });
  }

  _applyFactionImpact(option) {
    if (!option || !option.factionImpact) {
      return;
    }
    Object.keys(option.factionImpact).forEach((factionId) => {
      const delta = option.factionImpact[factionId] || 0;
      this.factionSupport[factionId] = clamp((this.factionSupport[factionId] || 60) + delta, 0, 100);
    });
  }

  _checkFactionThresholds() {
    FACTIONS.forEach((faction) => {
      const support = this.factionSupport[faction.id] || 0;
      if (support <= faction.revoltThreshold) {
        this._queueTurnNotification({
          title: `${faction.name}政变`,
          description: FACTION_IMPACT.revolt.description(faction.name),
          tag: '派系',
        });
        this._applyEffects(FACTION_IMPACT.revolt.effects);
        this.factionSupport[faction.id] = faction.revoltThreshold + 5;
      } else if (support >= faction.supportThreshold) {
        this._queueTurnNotification({
          title: `${faction.name}拥护`,
          description: FACTION_IMPACT.support.description(faction.name),
          tag: '派系',
        });
        this._applyEffects(FACTION_IMPACT.support.effects);
        this.factionSupport[faction.id] = faction.supportThreshold - 10;
      }
    });
  }

  _triggerDestinyEvent() {
    const event = DESTINY_EVENTS[Math.floor(this.randomSource() * DESTINY_EVENTS.length)];
    if (!event) {
      return;
    }
    this._applyEffects(event.effects || {});
    if (event.followUpStatus) {
      this._applyStatusEffects([event.followUpStatus]);
    }
    if (event.followUpCard) {
      this._enqueueStoryline([event.followUpCard]);
    }
    if (event.followUpFlag) {
      this.flags.add(event.followUpFlag);
    }
    this._queueTurnNotification({
      title: event.title,
      description: event.description,
      tag: '命运',
    });
  }

  _triggerDiplomacyEvent() {
    const kingdom = FOREIGN_KINGDOMS[Math.floor(this.randomSource() * FOREIGN_KINGDOMS.length)];
    const template = DIPLOMACY_EVENTS[Math.floor(this.randomSource() * DIPLOMACY_EVENTS.length)];
    if (!kingdom || !template) {
      return;
    }
    const buildOption = (option) => ({
      ...option,
      diplomacy: {
        kingdomId: kingdom.id,
        relationDelta: option.relationDelta || 0,
      },
    });
    this.overrideCard = {
      id: `diplomacy_${kingdom.id}_${template.id}_${this.turn}`,
      title: template.title,
      narrative: template.description(kingdom),
      badge: '外交',
      icon: 'renown',
      left: buildOption(template.left),
      right: buildOption(template.right),
    };
    this.activeSpecialMeta = {
      type: 'diplomacy',
      kingdomId: kingdom.id,
    };
    this.diplomacyCounter = 0;
  }

  _maybeTriggerRecruitment() {
    if (this.overrideCard || !this.recruitPool.length) {
      return;
    }
    if (this.randomSource() > RECRUIT_CHANCE) {
      return;
    }
    const index = Math.floor(this.randomSource() * this.recruitPool.length);
    const candidate = this.recruitPool[index];
    if (!candidate) {
      return;
    }
    this.overrideCard = {
      id: `recruit_event_${candidate.id}_${this.turn}`,
      title: `${candidate.name}求仕`,
      narrative: `${candidate.name}自${candidate.origin}到来，愿以${(candidate.traits || []).join('、') || '所学'}效力。`,
      badge: '招募',
      icon: 'people',
      left: {
        label: '授予官职',
        detail: '角色加入，威望+2',
        effects: { renown: 2 },
        recruit: candidate.id,
      },
      right: {
        label: '谢绝',
        detail: '声望-1 保守派+1',
        effects: { renown: -1 },
        factionImpact: { traditionalists: 1 },
      },
    };
    this.activeSpecialMeta = { type: 'recruitment', recruitId: candidate.id };
  }

  _applyDiplomacyOutcome(option) {
    if (!option) {
      return;
    }
    const payload = option.diplomacy || option;
    this._applyDiplomacyAttachment(payload);
  }

  _resolveSpecialOption(option) {
    if (!this.activeSpecialMeta) {
      return;
    }
    if (this.activeSpecialMeta.type === 'diplomacy') {
      this._applyDiplomacyOutcome(option);
      this.deferDiplomacyAttachment = true;
    }
    this.activeSpecialMeta = null;
  }

  _scheduleDelayed(option) {
    if (!option) {
      return;
    }
    if (option.delayedCards) {
      option.delayedCards.forEach((item) => {
        this.delayedQueue.push({
          turn: this.turn + (item.delay || 2),
          type: 'card',
          id: item.id,
        });
      });
    }
    if (option.delayedEvents) {
      option.delayedEvents.forEach((event) => {
        this.delayedQueue.push({
          turn: this.turn + (event.delay || 2),
          type: 'event',
          payload: event.payload,
        });
      });
    }
  }

  _processDelayedTriggers() {
    if (!this.delayedQueue.length) {
      return;
    }
    const remaining = [];
    this.delayedQueue.forEach((item) => {
      if (item.turn <= this.turn) {
        if (item.type === 'card' && item.id) {
          this._enqueueStoryline([item.id]);
        } else if (item.type === 'event' && item.payload) {
          this._queueTurnNotification(item.payload);
        }
      } else {
        remaining.push(item);
      }
    });
    this.delayedQueue = remaining;
  }

  _handleMiracle(option) {
    if (!option || !option.miracle) {
      return;
    }
    const { cost = {}, chance = 0.5, success = {}, fail = {} } = option.miracle;
    const canPay = Object.keys(cost).every((key) => (this.stats[key] || 0) >= (cost[key] || 0));
    if (!canPay) {
      return;
    }
    const costEffects = Object.keys(cost).reduce((acc, key) => {
      acc[key] = -(cost[key] || 0);
      return acc;
    }, {});
    this._applyEffects(costEffects);
    const succeed = this.randomSource() <= chance;
    if (succeed && success.effects) {
      this._applyEffects(success.effects);
    } else if (!succeed && fail.effects) {
      this._applyEffects(fail.effects);
    }
    this._queueTurnNotification({
      title: succeed ? success.title || '奇迹降临' : fail.title || '祈祷无果',
      description: succeed
        ? success.description || '神迹回响于殿堂。'
        : fail.description || '神灵沉默，祭品化为尘埃。',
      tag: '奇迹',
    });
  }

  _applyTechProgress(progress) {
    if (!progress || !progress.branch || !progress.node) {
      return;
    }
    const branchState = this.techState[progress.branch];
    if (!branchState) {
      return;
    }
    const nodeState = branchState.nodes[progress.node];
    if (!nodeState || nodeState.unlocked) {
      return;
    }
    nodeState.progress += progress.points || 0;
    const nodeDef = this._findTechNode(progress.branch, progress.node);
    if (nodeDef && nodeState.progress >= nodeDef.cost) {
      nodeState.unlocked = true;
      nodeState.progress = nodeDef.cost;
      if (nodeDef.reward) {
        this._applyEffects(nodeDef.reward);
      }
      this._queueTurnNotification({
        title: `${nodeDef.name}完成`,
        description: nodeDef.description || '研究成果回馈王国。',
        tag: '科技',
      });
    }
  }

  _findTechNode(branchId, nodeId) {
    const branch = TECH_TREE[branchId];
    if (!branch) {
      return null;
    }
    return branch.nodes.find((node) => node.id === nodeId) || null;
  }

  _applyRulerGrowth(growth) {
    if (!growth) {
      return;
    }
    Object.keys(growth).forEach((stat) => {
      if (typeof this.ruler[stat] === 'number') {
        this.ruler[stat] = clamp(this.ruler[stat] + growth[stat], 0, 120);
      }
    });
  }

  _applyCharacterEffects(effects) {
    if (!effects) {
      return;
    }
    Object.keys(effects).forEach((id) => {
      const character = this._getCharacter(id);
      if (!character) {
        return;
      }
      const payload = effects[id];
      if (payload.loyalty) {
        character.loyalty = clamp(character.loyalty + payload.loyalty, 0, 100);
      }
      if (payload.health) {
        character.health = clamp(character.health + payload.health, 0, 100);
      }
      if (payload.attributes) {
        Object.keys(payload.attributes).forEach((attr) => {
          character.attributes[attr] = clamp(
            character.attributes[attr] + payload.attributes[attr],
            0,
            120,
          );
        });
      }
      if (payload.assignment) {
        character.assignment = payload.assignment;
      }
      if (payload.morale) {
        character.morale = clamp((character.morale || 60) + payload.morale, 0, 100);
      }
      if (payload.fatigue) {
        character.fatigue = clamp((character.fatigue || 0) + payload.fatigue, 0, 100);
      }
      if (payload.status) {
        character.status = payload.status;
      }
    });
  }

  _getCharacter(id) {
    return this.characters.find((char) => char.id === id);
  }

  _handleBattle(config) {
    if (!config) {
      return;
    }
    const commander = this._getCharacter(config.commander);
    const commanderPower = commander
      ? commander.attributes.martial + commander.loyalty * 0.2
      : this.ruler.martial;
    const tacticBonus = TACTIC_BONUS[config.tactic] || 0;
    const techBonus = this._countUnlockedTech('military') * 4;
    const armyBonus = (this.stats.army || 50) * 0.2;
    const roll = commanderPower + tacticBonus + techBonus + armyBonus + (this.randomSource() * 20 - 10);
    const success = roll >= 70;
    if (success) {
      if (config.reward) {
        this._applyEffects(config.reward);
      }
      if (commander) {
        commander.loyalty = clamp(commander.loyalty + 4, 0, 100);
      }
      this._queueTurnNotification({
        title: '捷报',
        description: `${commander ? commander.name : '王军'}告捷，敌军溃散。`,
        tag: '军事',
      });
    } else {
      if (config.failure) {
        this._applyEffects(config.failure);
      }
      if (commander) {
        commander.health = clamp(commander.health - 10, 0, 100);
      }
      this._queueTurnNotification({
        title: '败报',
        description: `${commander ? commander.name : '王军'}失利，需要整军待发。`,
        tag: '军事',
      });
    }
  }

  _countUnlockedTech(branchId) {
    const branchState = this.techState[branchId];
    if (!branchState) {
      return 0;
    }
    return Object.values(branchState.nodes).filter((node) => node.unlocked).length;
  }

  _applyDiplomacyAttachment(config) {
    if (!config) {
      return;
    }
    if (this.deferDiplomacyAttachment) {
      this.deferDiplomacyAttachment = false;
      return;
    }
    const kingdomId = config.kingdomId || config.kingdom;
    if (!kingdomId) {
      return;
    }
    const current = this.foreignRelations[kingdomId] || 50;
    const delta = config.relationDelta ?? config.relation ?? 0;
    this.foreignRelations[kingdomId] = clamp(current + delta, 0, 100);
  }

  _handleLoyaltyCheck(config) {
    if (!config || !config.target) {
      return;
    }
    const targetChar = this._getCharacter(config.target);
    if (!targetChar) {
      return;
    }
    const base = targetChar.loyalty + (this.randomSource() * 20 - 10);
    const pass = base >= (config.threshold || 60);
    if (pass && config.success) {
      this._applyCharacterEffects({ [config.target]: config.success });
    } else if (!pass && config.fail) {
      this._applyCharacterEffects({ [config.target]: config.fail });
    }
  }

  _recruitCharacter(id) {
    if (this._getCharacter(id)) {
      return;
    }
    const index = this.recruitPool.findIndex((char) => char.id === id);
    if (index === -1) {
      return;
    }
    if (this.characters.length >= 4) {
      this._queueTurnNotification({
        title: '席位已满',
        description: '王廷已满员，需先调离将领才能再招募。',
        tag: '角色',
      });
      return;
    }
    const candidate = this.recruitPool.splice(index, 1)[0];
    candidate.status = 'idle';
    candidate.assignment = '待命';
    candidate.morale = candidate.morale || 65;
    this.characters.push(candidate);
    this.flags.add(`char_${id}_recruited`);
    this._queueTurnNotification({
      title: `${candidate.name}入阁`,
      description: `${candidate.name}宣誓效忠，等待任命。`,
      tag: '角色',
    });
  }

  _dismissCharacter(id) {
    const index = this.characters.findIndex((char) => char.id === id);
    if (index === -1) {
      return;
    }
    const char = this.characters.splice(index, 1)[0];
    char.status = 'pool';
    this.recruitPool.push(char);
    this.flags.delete(`char_${id}_recruited`);
  }

  _handleRecruit(option) {
    if (!option) {
      return;
    }
    const recruits = [];
    if (option.recruit) {
      recruits.push(option.recruit);
    }
    if (option.recruits && Array.isArray(option.recruits)) {
      recruits.push(...option.recruits);
    }
    recruits.forEach((id) => this._recruitCharacter(id));

    if (option.dismissCharacter) {
      this._dismissCharacter(option.dismissCharacter);
    }
  }

  _applyRegionImpact(impact) {
    if (!impact) {
      return;
    }
    const impacts = Array.isArray(impact) ? impact : [impact];
    impacts.forEach((item) => {
      const state = this.regionStates[item.id];
      if (!state) {
        return;
      }
      if (typeof item.prosperity === 'number') {
        state.prosperity = clamp(state.prosperity + item.prosperity, 0, 100);
      }
      if (typeof item.control === 'number') {
        state.control = clamp(state.control + item.control, 0, 100);
      }
      if (typeof item.unrest === 'number') {
        state.unrest = clamp(state.unrest + item.unrest, 0, 100);
      }
    });
  }

  _loadLegacy() {
    let legacy = DEFAULT_LEGACY;
    if (typeof wx !== 'undefined' && wx.getStorageSync) {
      try {
        legacy = wx.getStorageSync(LEGACY_KEY) || DEFAULT_LEGACY;
      } catch (err) {
        legacy = DEFAULT_LEGACY;
      }
    } else if (typeof localStorage !== 'undefined') {
      try {
        const raw = localStorage.getItem(LEGACY_KEY);
        if (raw) {
          legacy = JSON.parse(raw);
        }
      } catch (err) {
        legacy = DEFAULT_LEGACY;
      }
    }
    return legacy || DEFAULT_LEGACY;
  }

  _saveLegacy(payload) {
    if (typeof wx !== 'undefined' && wx.setStorage) {
      try {
        wx.setStorage({ key: LEGACY_KEY, data: payload });
      } catch (err) {
        // ignore
      }
    } else if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(LEGACY_KEY, JSON.stringify(payload));
      } catch (err) {
        // ignore
      }
    }
  }

  _applyLegacyBonus() {
    if (!this.legacy || !Array.isArray(this.legacy.unlocked)) {
      return;
    }
    this.legacy.unlocked.forEach((id) => {
      const entry = LEGACY_UNLOCKS.find((item) => item.id === id);
      if (entry && entry.bonus) {
        this._applyEffects(entry.bonus);
      }
    });
  }

  _finalizeLegacy() {
    if (this.legacyFinalized) {
      return;
    }
    const stats = {
      maxWealth: this.statPeaks.wealth || 0,
      maxTech: this.statPeaks.tech || 0,
      maxRenown: this.statPeaks.renown || 0,
      maxPeople: this.statPeaks.people || 0,
    };
    const unlockedSet = new Set(this.legacy?.unlocked || []);
    LEGACY_UNLOCKS.forEach((entry) => {
      if (entry.condition(stats)) {
        unlockedSet.add(entry.id);
      }
    });
    const payload = {
      unlocked: [...unlockedSet],
      stats,
    };
    this._saveLegacy(payload);
    this.legacyFinalized = true;
  }

  getFactionDisplay() {
    return FACTIONS.map((faction) => ({
      id: faction.id,
      name: faction.name,
      color: faction.color,
      support: Math.round(this.factionSupport[faction.id] || 0),
    }));
  }

  getTimelineEntries(limit = 6) {
    return this.decisionLog.slice(-limit);
  }

  getCharacterRoster() {
    return this.characters.map((char) => ({
      id: char.id,
      name: char.name,
      role: char.role,
      loyalty: Math.round(char.loyalty),
      health: Math.round(char.health),
      attributes: { ...char.attributes },
      portrait: char.portrait,
      traits: [...(char.traits || [])],
      assignment: char.assignment,
      morale: Math.round(char.morale || 0),
      fatigue: Math.round(char.fatigue || 0),
    }));
  }

  getRulerStats() {
    return { ...this.ruler };
  }

  getTechSummary() {
    const summary = {};
    Object.keys(this.techState).forEach((branchId) => {
      const branch = TECH_TREE[branchId];
      const branchState = this.techState[branchId];
      const unlocked = Object.keys(branchState.nodes).filter(
        (nodeId) => branchState.nodes[nodeId].unlocked,
      );
      summary[branchId] = {
        name: branch?.name || branchId,
        unlocked,
        total: Object.keys(branchState.nodes).length,
      };
    });
    return summary;
  }

  _pickInitialPrologue() {
    const available = PROLOGUE_IDS.filter((id) => CARD_LIBRARY[id]);
    if (!available.length) {
      return STORYLINE_INTRO[0];
    }
    const index = Math.floor(this.randomSource() * available.length);
    return available[index];
  }

  getRegionStates() {
    return { ...this.regionStates };
  }
}
