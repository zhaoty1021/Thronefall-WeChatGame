import GameEngine from './core/engine';
import GameView, { decisionThreshold } from './ui/game_view';
import { canvas, stage } from './render';

// 处理触摸交互与渲染循环的主控制器
export default class Main {
  constructor() {
    this.engine = new GameEngine();
    this.view = new GameView(this.engine);
    this.touchState = {
      active: false,
      startX: 0,
      currentX: 0,
      startedInsideCard: false,
      tapRegion: null,
      startTime: 0,
    };

    this._handleTouchStart = this._handleTouchStart.bind(this);
    this._handleTouchMove = this._handleTouchMove.bind(this);
    this._handleTouchEnd = this._handleTouchEnd.bind(this);

    if (typeof wx !== 'undefined' && wx.onTouchStart) {
      this.useWxTouch = true;
      wx.onTouchStart(this._handleTouchStart);
      wx.onTouchMove(this._handleTouchMove);
      wx.onTouchEnd(this._handleTouchEnd);
      wx.onTouchCancel(this._handleTouchEnd);
    } else if (canvas && canvas.addEventListener) {
      // H5 环境下直接监听 canvas 触摸
      canvas.addEventListener('touchstart', this._handleTouchStart);
      canvas.addEventListener('touchmove', this._handleTouchMove);
      canvas.addEventListener('touchend', this._handleTouchEnd);
      canvas.addEventListener('touchcancel', this._handleTouchEnd);
    }

    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _loop() {
    this.view.render();
    requestAnimationFrame(this._loop);
  }

  // 记录触摸起点，判断是否在卡牌内开始滑动
  _handleTouchStart(event) {
    if (this.engine.hasPendingStartEvent()) {
      this.engine.resolveStartEvent();
      return;
    }

    const touch = event.touches[0];
    if (!touch) {
      return;
    }

    const position = this._normalizePoint(touch);

    if (this.engine.isGameOver()) {
      this.restartPending = true;
      return;
    }

    this.touchState.active = true;
    this.touchState.startX = position.x;
    this.touchState.currentX = position.x;
    this.touchState.startedInsideCard = this._isInsideCard(position);
    const sealRegion = this._detectSealRegion(position);
    this.touchState.tapRegion = sealRegion || (position.x < stage.width / 2 ? 'left' : 'right');
    this.touchState.startTime = Date.now();

    if (!this.touchState.startedInsideCard) {
      this.touchState.active = false;
      this.touchState.tapOnly = true;
    } else {
      this.touchState.tapOnly = false;
    }
  }

  // 拖拽中实时更新偏移量，驱动 UI 动画
  _handleTouchMove(event) {
    if (!this.touchState.startedInsideCard || this.engine.isGameOver()) {
      return;
    }

    const touch = event.touches[0];
    if (!touch) {
      return;
    }

    const { x } = this._normalizePoint(touch);
    this.touchState.currentX = x;
    const offset = this.touchState.currentX - this.touchState.startX;
    this.view.setDragOffset(offset);
  }

  // 松手后根据滑动距离/点击区域决定左右选项
  _handleTouchEnd(event) {
    if (this.engine.isGameOver()) {
      if (this.restartPending) {
        this.restartPending = false;
        this.engine.reset();
        this.view.resetDrag();
      }
      return;
    }

    const duration = Date.now() - (this.touchState.startTime || Date.now());

    if (this.touchState.startedInsideCard) {
      const offset = this.touchState.currentX - this.touchState.startX;
      const absOffset = Math.abs(offset);

      if (absOffset >= decisionThreshold) {
        const direction = offset < 0 ? 'left' : 'right';
        this._commitDecision(direction);
      } else if (duration < 200) {
        this._commitDecision(this.touchState.tapRegion || 'left');
      }
    } else if (this.touchState.tapOnly && duration < 200) {
      this._commitDecision(this.touchState.tapRegion || 'left');
    }

    this.touchState.active = false;
    this.touchState.startedInsideCard = false;
    this.touchState.tapOnly = false;
    this.view.resetDrag();
  }

  // 将决策传给引擎，若结局出现则等待下一次点击重开
  _commitDecision(direction) {
    const result = this.engine.choose(direction);
    if (result.type === 'gameOver') {
      this.restartPending = false;
    }
  }

  _isInsideCard(point) {
    const bounds = this.view.getCardBounds();
    return (
      point.x >= bounds.x &&
      point.x <= bounds.x + bounds.width &&
      point.y >= bounds.y &&
      point.y <= bounds.y + bounds.height
    );
  }

  // 小程序触摸事件在子域中可能缺少 DOM，可直接读取 client/page 坐标
  _normalizePoint(touch) {
    const x =
      touch.clientX !== undefined
        ? touch.clientX
        : touch.pageX !== undefined
        ? touch.pageX
        : touch.x || 0;
    const y =
      touch.clientY !== undefined
        ? touch.clientY
        : touch.pageY !== undefined
        ? touch.pageY
        : touch.y || 0;
    return { x, y };
  }

  _detectSealRegion(point) {
    return null;
  }
}
