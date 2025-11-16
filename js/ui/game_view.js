import { stage } from '../render';
import { STAT_DEFINITIONS } from '../core/constants';
import { REGIONS } from '../data/regions.js';

const MAP_MARGIN = 20;
const MAP_HEIGHT = 120;
const CHARACTER_PANEL_HEIGHT = 170;
const CARD_RADIUS = 24;
const DECISION_THRESHOLD = 80;
const CARD_WIDTH = Math.min(stage.width - MAP_MARGIN * 2, 420);
const CARD_HEIGHT = Math.min(stage.height * 0.45, 380);
const TIMELINE_HEIGHT = 90;

const drawRoundedRect = (ctx, x, y, width, height, radius) => {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
  ctx.fill();
};

const wrapText = (ctx, text, x, y, maxWidth, lineHeight) => {
  const words = text.split('');
  let line = '';
  let cursor = y;

  words.forEach((char, index) => {
    const testLine = line + char;
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && index > 0) {
      ctx.fillText(line, x, cursor);
      line = char;
      cursor += lineHeight;
    } else {
      line = testLine;
    }
  });

  if (line) {
    ctx.fillText(line, x, cursor);
  }
};

export default class GameView {
  constructor(engine) {
    this.engine = engine;
    this.ctx = stage.ctx;
    this.dragOffset = 0;
    this.lastDecision = null;
  }

  setDragOffset(offset) {
    this.dragOffset = offset;
  }

  resetDrag() {
    this.dragOffset = 0;
  }

  render() {
    const { ctx } = this;
    ctx.clearRect(0, 0, stage.width, stage.height);
    this._renderBackground();
    this._renderStats();
    this._renderCharacters();
    this._renderCard();
    this._renderStartEvent();
    this._renderFactions();
    this._renderHistoryPanel();
    this._renderStatuses();
    this._renderHint();

    if (this.engine.isGameOver()) {
      this._renderEndingOverlay();
    }
  }

  getCardBounds() {
    const x = MAP_MARGIN;
    const y = MAP_MARGIN + MAP_HEIGHT + CHARACTER_PANEL_HEIGHT + 70;
    return {
      x,
      y,
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
    };
  }

  _renderBackground() {
    const { ctx } = this;
    const gradient = ctx.createLinearGradient(0, 0, stage.width, stage.height);
    gradient.addColorStop(0, '#3b2b1f');
    gradient.addColorStop(1, '#1c1410');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, stage.width, stage.height);

    ctx.fillStyle = '#f5d8a7';
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < stage.width; i += 30) {
      ctx.fillRect(i, 0, 18, stage.height);
    }
    ctx.globalAlpha = 1;
  }

  _renderStats() {
    const { ctx } = this;
    const mapX = MAP_MARGIN;
    const mapY = MAP_MARGIN;
    const mapWidth = stage.width - MAP_MARGIN * 2;
    const mapHeight = MAP_HEIGHT;
    const gradient = ctx.createLinearGradient(mapX, mapY, mapX, mapY + mapHeight);
    gradient.addColorStop(0, '#2f3f2c');
    gradient.addColorStop(1, '#1c2620');
    ctx.fillStyle = gradient;
    ctx.fillRect(mapX, mapY, mapWidth, mapHeight);
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.strokeRect(mapX, mapY, mapWidth, mapHeight);

    const rivers = [
      { sx: mapX + 40, sy: mapY + 30, ex: mapX + mapWidth - 60, ey: mapY + 120 },
      { sx: mapX + 120, sy: mapY + 20, ex: mapX + 180, ey: mapY + 100 },
    ];
    ctx.strokeStyle = 'rgba(120,180,200,0.4)';
    ctx.lineWidth = 2;
    rivers.forEach((river) => {
      ctx.beginPath();
      ctx.moveTo(river.sx, river.sy);
      ctx.lineTo(river.ex, river.ey);
      ctx.stroke();
    });

    ctx.fillStyle = '#f7d87c';
    const regionStates = this.engine.getRegionStates();
    REGIONS.forEach((region) => {
      const px = mapX + (region.pos?.x || 0.5) * mapWidth;
      const py = mapY + (region.pos?.y || 0.5) * mapHeight;
      const info = regionStates[region.id] || {};
      const prosperity = info.prosperity || 50;
      const unrest = info.unrest || 20;
      const control = info.control || 50;
      const colorR = Math.min(255, 80 + unrest * 1.5);
      const colorG = Math.min(255, 80 + prosperity * 1.5);
      const colorB = Math.min(255, 100 + control);
      ctx.fillStyle = `rgba(${colorR},${colorG},${colorB},0.8)`;
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '10px serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(region.name, px + 8, py + 4);
    });

    ctx.font = '12px monospace';
    ctx.fillStyle = '#fff';
    const dayLabel = `第${this.engine.turn}回合`;
    ctx.fillText(dayLabel, mapX + mapWidth - ctx.measureText(dayLabel).width - 10, mapY + 16);

    const statStartY = mapY + mapHeight + 18;
    STAT_DEFINITIONS.forEach((stat, index) => {
      const col = index % 3;
      const row = Math.floor(index / 3);
      const x = mapX + col * ((mapWidth - 40) / 3) + 10;
      const y = statStartY + row * 22;
      ctx.fillStyle = stat.color;
      ctx.font = '13px serif';
      ctx.fillText(`${stat.label}: ${Math.round(this.engine.stats[stat.key] || 0)}`, x, y);
    });
  }

  _renderCharacters() {
    const roster = this.engine.getCharacterRoster();
    const { ctx } = this;
    const panelX = MAP_MARGIN;
    const panelY = MAP_MARGIN + MAP_HEIGHT + 70;
    const panelW = stage.width - MAP_MARGIN * 2;
    const panelH = CHARACTER_PANEL_HEIGHT;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(panelX, panelY, panelW, panelH);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.strokeRect(panelX, panelY, panelW, panelH);
    ctx.fillStyle = '#fff';
    ctx.font = '16px serif';
    ctx.fillText('宫廷将领', panelX + 10, panelY + 20);

    const maxRows = 2;
    const rowHeight = 60;
    const availableWidth = panelW - 20;
    const cardsPerRow = Math.max(2, Math.floor(availableWidth / 200));
    const cardWidth = Math.min(180, availableWidth / cardsPerRow - 10);
    const cardHeight = 56;
    ctx.font = '12px serif';
    roster.slice(0, cardsPerRow * maxRows).forEach((char, index) => {
      const row = Math.floor(index / cardsPerRow);
      const col = index % cardsPerRow;
      const x = panelX + 10 + col * (cardWidth + 12);
      const y = panelY + 28 + row * rowHeight;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x, y, cardWidth, cardHeight);
      ctx.fillStyle = '#fff';
      ctx.font = '13px serif';
      ctx.fillText(char.name, x + 8, y + 18);
      ctx.font = '11px monospace';
      ctx.fillText(`忠${char.loyalty} 健${char.health} 任${char.assignment || '待命'}`, x + 8, y + 34);
      ctx.fillText(
        `武${char.attributes.martial} 智${char.attributes.intellect} 士${char.morale}`,
        x + 8,
        y + 48,
      );
    });
  }

  _renderCard() {
    const card = this.engine.currentCard;
    if (!card) {
      return;
    }
    const { ctx } = this;
    const bounds = this.getCardBounds();
    const centerX = bounds.x + bounds.width / 2;
    const slideRatio = Math.min(Math.abs(this.dragOffset) / DECISION_THRESHOLD, 1);
    const slideDirection = this.dragOffset === 0 ? 0 : this.dragOffset / Math.abs(this.dragOffset);

    ctx.save();
    ctx.translate(this.dragOffset, 0);
    ctx.fillStyle = `rgba(255,255,255,${0.15 + slideRatio * 0.15})`;
    drawRoundedRect(ctx, bounds.x, bounds.y, bounds.width, bounds.height, CARD_RADIUS);

    ctx.fillStyle = '#0d0815';
    drawRoundedRect(ctx, bounds.x + 4, bounds.y + 4, bounds.width - 8, bounds.height - 8, CARD_RADIUS - 4);

    ctx.fillStyle = '#ffffff';
    ctx.font = '20px serif';
    ctx.fillText(card.title, bounds.x + 24, bounds.y + 44);

    if (card.badge) {
      ctx.font = '11px monospace';
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillText(card.badge, bounds.x + 24, bounds.y + 62);
    }

    const narrativeStart = card.badge ? bounds.y + 92 : bounds.y + 76;
    ctx.font = '14px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    wrapText(ctx, card.narrative, bounds.x + 24, narrativeStart, bounds.width - 48, 20);

    const optionTop = bounds.y + bounds.height - 140;
    ctx.font = '12px sans-serif';
    ctx.fillStyle = slideDirection <= 0 ? '#ff9c9c' : 'rgba(255,255,255,0.5)';
    wrapText(ctx, card.left.label, bounds.x + 24, optionTop, bounds.width / 2 - 40, 18);
    ctx.fillStyle = slideDirection >= 0 ? '#9cd1ff' : 'rgba(255,255,255,0.5)';
    wrapText(ctx, card.right.label, centerX + 16, optionTop, bounds.width / 2 - 40, 18);

    ctx.font = '12px monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    wrapText(ctx, card.left.detail, bounds.x + 24, optionTop + 32, bounds.width / 2 - 40, 16);
    wrapText(ctx, card.right.detail, centerX + 16, optionTop + 32, bounds.width / 2 - 40, 16);

    ctx.restore();
  }

  _renderHint() {
    const { ctx } = this;
    ctx.font = '12px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.textAlign = 'center';
    ctx.fillText('拖动卡牌或点击蜡封印章做出抉择', stage.width / 2, stage.height - 8);
    ctx.textAlign = 'left';
  }

  _renderStatuses() {
    const { ctx } = this;
    const policies = this.engine.getActivePolicies();
    const effects = this.engine.getActiveEffects();
    ctx.font = '11px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    const panelX = stage.width - 230;
    const panelY = MAP_MARGIN + 10;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(panelX - 10, panelY - 20, 210, 90);
    const policyText =
      policies.length > 0 ? policies.map((p) => `${p.name}`).join(' / ') : '暂无政策';
    ctx.fillText(`政策: ${policyText}`, panelX, panelY);
    const effectText =
      effects.length > 0
        ? effects
            .map((effect) => `${effect.label}(${effect.remaining > 0 ? effect.remaining : '∞'})`)
            .join(' / ')
        : '暂无持续效果';
    ctx.fillText(`状态: ${effectText}`, panelX, panelY + 20);
    const techSummary = this.engine.getTechSummary();
    const techText = Object.values(techSummary)
      .map((branch) => `${branch.name}${branch.unlocked.length}/${branch.total}`)
      .join(' ');
    ctx.fillText(`科技: ${techText}`, panelX, panelY + 40);
  }

  _renderStartEvent() {
    if (!this.engine.hasPendingStartEvent()) {
      return;
    }
    const event = this.engine.getStartEvent();
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 8, 16, 0.85)';
    ctx.fillRect(15, stage.height * 0.12, stage.width - 30, 120);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.strokeRect(15, stage.height * 0.12, stage.width - 30, 120);
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px serif';
    ctx.textAlign = 'center';
    ctx.fillText(event.title || '突发事件', stage.width / 2, stage.height * 0.12 + 28);
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'left';
    wrapText(ctx, event.description || '', 30, stage.height * 0.12 + 50, stage.width - 60, 18);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('轻触屏幕继续', stage.width / 2, stage.height * 0.12 + 100);
    ctx.restore();
  }

  _renderEndingOverlay() {
    const { ctx } = this;
    const ending = this.engine.gameOverReason;
    ctx.fillStyle = 'rgba(12, 6, 18, 0.88)';
    ctx.fillRect(0, 0, stage.width, stage.height);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '22px serif';
    ctx.fillText(ending.title || '命运终结', stage.width / 2, stage.height / 2 - 40);

    ctx.font = '14px sans-serif';
    ctx.textAlign = 'left';
    wrapText(ctx, ending.description || '王国的命运尘埃落定。', stage.width / 2 - 120, stage.height / 2, 240, 22);

    ctx.font = '12px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(ending.tag || '结局', stage.width / 2, stage.height / 2 + 80);

    ctx.font = '13px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('轻触继续王权之旅', stage.width / 2, stage.height / 2 + 120);
    ctx.textAlign = 'left';
  }

  _renderHistoryPanel() {
    const { ctx } = this;
    const entries = this.engine.history.slice(0, 6);
    if (!entries.length) {
      return;
    }
    const panelY = stage.height - 120;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(20, panelY, stage.width - 40, 100);
    ctx.fillStyle = '#fff';
    ctx.font = '12px serif';
    ctx.fillText('决策记录', 30, panelY + 18);
    ctx.font = '10px monospace';
    entries.forEach((entry, index) => {
      const y = panelY + 34 + index * 12;
      const option = entry.optionLabel || (entry.decision === 'left' ? '左策' : '右策');
      const title = entry.cardTitle || entry.cardId;
      const line = `${entry.turn}回合 · ${title} · ${option}`;
      ctx.fillText(line, 32, y);
    });
  }

  _renderFactions() {
    const factions = this.engine.getFactionDisplay();
    const { ctx } = this;
    const startX = 40;
    const baseY = stage.height - TIMELINE_HEIGHT - 50;
    const width = stage.width - 80;
    const step = width / factions.length;

    factions.forEach((faction, index) => {
      const x = startX + index * step;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(x, baseY, step - 20, 12);
      ctx.fillStyle = faction.color;
      ctx.fillRect(x, baseY, ((step - 20) * faction.support) / 100, 12);
      ctx.fillStyle = '#fff';
      ctx.font = '10px serif';
      ctx.fillText(`${faction.name} ${faction.support}`, x, baseY - 4);
    });
  }

}

export const decisionThreshold = DECISION_THRESHOLD;
