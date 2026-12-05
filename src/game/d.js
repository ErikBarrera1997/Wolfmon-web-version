import { Screen, SCREEN_W, SCREEN_H } from './p.js';
import { c } from './c.js';
import * as m from './m.js';
import { e } from './e.js';
import { b, getRowHeight } from './b.js';

function getString(id) {
  try {
    return c.getString(id) ?? '';
  } catch (_error) {
    return '';
  }
}

export class d extends Screen {
  static aMenuWidth = Math.floor(SCREEN_W * 85 / 100);
  // d.java (static {}): la tabla short[] a indexa los mensajes del prólogo.
  // El índice 1 es 53 y la serie termina en 59 para la séptima escena; la
  // ilustración sólo aparece en las escenas 2..6 (297 = assets/ay.png ...
  // 301 = assets/bc.png). La escena 1 no lleva imagen y la 7 tampoco.
  static aIntroMessages = new Int16Array([-1, 53, 54, 55, 56, 57, 58, 59]);
  static aIntroSceneSprites = new Int16Array([-1, -1, 297, 298, 299, 300, 301, -1]);
  // d.java:392-477 (enterLocation). Ilustración por nivel de historia; los
  // niveles 2, 6 y 7 cambian de imagen en visitas posteriores.
  static aLocationSceneSprites = new Int16Array([-1, 304, 302, 318, 320, 321, 330, 331, 333, 335]);
  static bLocationMessages = new Int32Array([-1, 124, 68, 143, 128, 169, 167, 176, 37, 151]);
  // d.java:6 (campo e): separación entre ilustración, texto y bordes.
  static BORDER = SCREEN_H > 129 ? 6 : 1;
  static FOG_COLS = (SCREEN_W >> 4) + 1;
  static FOG_ROWS = (SCREEN_H >> 4) + 1;

  constructor() {
    super();
    this.scene = 0;
    this.transitionFrame = 0;
    this.transitionTime = 0;
    this.transitionActive = false;
    this.transitionReverse = false;
    this.autoAdvanceTime = 0;
    this.illustrationSprite = -1;
    this.illustrationY = 0;
    this.spriteHeight = 0;
    this.textOffsetY = 0;
    this.textAreaHeight = 0;
    this.message = null;
    this.list = null;
    this.sceneNeedsLoad = false;
    this.pendingSkip = false;
    this.isContinueMode = false;
    this.mode = 'idle';
    this.locationLevel = -1;
    this.visitIndex = 0;
    this.locationVisits = Object.create(null);
  }

  showContinueGameMenu() {
    this.mode = 'continue';
    this.isContinueMode = true;
    this.scene = 1;
    this.illustrationSprite = -1;
    this.illustrationY = 0;
    this.spriteHeight = 0;
    this.pendingSkip = false;
    this.setTitle('', 0);
    this.setTitle(getString(2), 1);
    this.sceneNeedsLoad = true;
    this.beginSceneTransition(false);
  }

  showNewGameMenu() {
    this.mode = 'intro';
    this.locationLevel = 0;
    this.isContinueMode = false;
    this.scene = 1;
    this.illustrationSprite = -1;
    this.illustrationY = 0;
    this.spriteHeight = 0;
    this.pendingSkip = false;
    this.visitIndex = 0;
    this.locationVisits = Object.create(null);
    this.setTitle(getString(3), 0);
    this.setTitle(getString(33), 1);
    this.sceneNeedsLoad = true;
    this.beginSceneTransition(false);
  }

  // d.java:392-477. Cada escena de ubicación se muestra cuando el juego
  // dispara el evento 18 (h.b = r), no formando una secuencia al empezar.
  enterLocation(level) {
    this.mode = 'location';
    this.locationLevel = level;
    this.isContinueMode = false;
    this.scene = level;
    this.illustrationSprite = -1;
    this.illustrationY = 0;
    this.spriteHeight = 0;
    this.pendingSkip = false;
    this.visitIndex = this.locationVisits[level] || 0;
    this.locationVisits[level] = this.visitIndex + 1;
    if (level === 8) {
      this.setTitle(getString(4), 0);
      this.setTitle(getString(5), 1);
    } else {
      this.setTitle(getString(3), 0);
      this.setTitle('', 1);
    }
    this.sceneNeedsLoad = true;
    this.beginSceneTransition(false);
  }

  beginSceneTransition(reverse) {
    this.transitionFrame = 0;
    this.transitionTime = 0;
    this.transitionActive = true;
    this.transitionReverse = Boolean(reverse);
    this.autoAdvanceTime = 0;
  }

  update(deltaMs) {
    if (this.sceneNeedsLoad) {
      this.loadScene(this.scene);
      this.sceneNeedsLoad = false;
    }

    if (this.transitionActive) {
      this.transitionTime += deltaMs;
      while (this.transitionTime >= 50 && this.transitionFrame < 6) {
        this.transitionTime -= 50;
        this.transitionFrame++;
      }
      if (this.transitionFrame >= 6) {
        this.transitionActive = false;
        this.transitionFrame = 0;
        this.transitionTime = 0;
        // La transición de entrada (false) sólo revela la escena; la de
        // cierre (true) confirma que el jugador terminó de leerla.
        if (this.transitionReverse) {
          this.transitionReverse = false;
          this.advanceScene();
        }
      }
      return;
    }

    // d.java:240-243 sólo acumula los 3000 ms en modo "continuar".
    if (this.isContinueMode) {
      this.autoAdvanceTime += deltaMs;
      if (this.autoAdvanceTime > 3000) {
        this.autoAdvanceTime = 0;
        this.beginSceneTransition(true);
      }
    }
  }

  advanceScene() {
    // d.java:advanceSceneTimer. Al terminar la transición de cierre (Ok/Skip)
    // avanza una escena del prólogo; sólo se avanza al pulsar, nunca por dt.
    if (this.mode === 'intro') {
      if (this.pendingSkip || this.scene >= 7) {
        this.finishIntro();
        return;
      }
      this.scene++;
      this.sceneNeedsLoad = true;
      this.beginSceneTransition(false);
      return;
    }
    if (this.mode === 'location') {
      // Vuelve al juego y limpia el disparador de historia (i.r = -1).
      m.postEvent(25, this);
      return;
    }
    if (this.scene >= 1 && this.scene <= 7) {
      this.scene++;
      if (this.scene > 7) {
        m.postEvent(25, null);
        return;
      }
      this.sceneNeedsLoad = true;
      this.beginSceneTransition(false);
    }
  }

  finishIntro() {
    this.pendingSkip = false;
    m.postEvent(25, this);
  }

  locationSpriteFor(level, visit) {
    if (level < 0 || level >= d.aLocationSceneSprites.length) return -1;
    // d.java:402-472: el segundo pase por la cueva/ciudad usa otra imagen y
    // a partir del tercero sólo queda el texto.
    if (level === 2) return visit === 0 ? 302 : (visit === 1 ? 334 : -1);
    if (level === 6) return visit === 0 ? 330 : (visit === 1 ? 332 : -1);
    if (level === 7) return visit === 0 ? 331 : -1;
    return d.aLocationSceneSprites[level];
  }

  locationMessageFor(level, visit) {
    if (level === 2) return visit === 0 ? 68 : (visit === 1 ? 69 : 70);
    if (level === 6) return visit === 0 ? 167 : (visit === 1 ? 168 : 36);
    if (level === 7) return visit === 0 ? 176 : 36;
    if (level >= 0 && level < d.bLocationMessages.length) return d.bLocationMessages[level];
    return -1;
  }

  loadScene(scene) {
    let sprite = -1;
    let msgId = -1;

    if (this.mode === 'intro') {
      if (scene >= 0 && scene < d.aIntroSceneSprites.length) sprite = d.aIntroSceneSprites[scene];
      if (scene >= 0 && scene < d.aIntroMessages.length) msgId = d.aIntroMessages[scene];
    } else if (this.mode === 'location') {
      sprite = this.locationSpriteFor(this.locationLevel, this.visitIndex);
      msgId = this.locationMessageFor(this.locationLevel, this.visitIndex);
    } else if (scene >= 0 && scene < d.bLocationMessages.length) {
      msgId = d.bLocationMessages[scene];
    }

    this.illustrationSprite = sprite;
    if (sprite >= 0) {
      try { this.spriteHeight = c.getSpriteData(sprite, 3); } catch (_e) { this.spriteHeight = 0; }
    } else {
      this.spriteHeight = 0;
    }

    if (msgId >= 0) {
      this.showMessage(msgId);
      return;
    }
    this.list = null;
  }

  showMessage(messageId) {
    const text = getString(messageId);
    // d.java:showMessage -> new e(texto, d.a (=85% del ancho), 2).
    const item = new e(text ?? '', d.aMenuWidth, 2);
    this.message = item;
    this.textAreaHeight = item.totalH ?? 0;
    const rowH = getRowHeight();
    const border = d.BORDER;

    let listHeight;
    if (this.illustrationSprite >= 0 && this.spriteHeight > 0) {
      // d.java:computeListHeight: la ilustración y el texto se centran en el
      // espacio que queda sobre la barra de teclas; si el texto no cabe, la
      // lista se recorta y se puede desplazar con 1/2.
      const availH = SCREEN_H - this.spriteHeight - border - rowH;
      let offsetY = 0;
      if (availH > this.textAreaHeight) {
        offsetY = (availH - this.textAreaHeight) >> 1;
        listHeight = this.textAreaHeight;
      } else {
        listHeight = availH;
      }
      this.illustrationY = offsetY + border + (this.spriteHeight >> 1);
      this.textOffsetY = offsetY + border + this.spriteHeight + border;
    } else {
      this.illustrationY = 0;
      this.textOffsetY = Math.max(rowH + 4, (SCREEN_H - this.textAreaHeight) >> 1);
      listHeight = SCREEN_H;
    }
    this.list = new b([item], listHeight, null, null);
  }

  paintScreen(graphics) {
    graphics.setColor(0);
    graphics.fillRect(0, 0, SCREEN_W, SCREEN_H);

    if (this.illustrationSprite >= 0 && this.spriteHeight > 0) {
      try {
        c.drawSprite(this.illustrationSprite, SCREEN_W >> 1, this.illustrationY, graphics);
      } catch (_e) {}
    }

    if (this.list) {
      graphics.setColor(13421772);
      const listX = ((SCREEN_W - this.list._contentW) >> 1);
      const listY = this.textOffsetY;
      try { this.list.drawArrows(graphics, listX, listY); } catch (_e) {}
    }

    this.paintFogOverlay(graphics);
    graphics.setClip(0, 0, SCREEN_W, SCREEN_H);
  }

  // d.java:paintFogOverlay. La transición se dibuja con los seis tiles de
  // ax.png (sprites 291..296) en rejilla de 16 px: 291 es negro total y 296
  // casi transparente. Al revelar se avanza 291+d; al cerrar se retrocede
  // desde 296 hasta 291.
  paintFogOverlay(graphics) {
    if (!this.transitionActive) return;
    if (this.mode === 'continue') {
      try { graphics.setClip(0, this.textOffsetY, SCREEN_W, this.textAreaHeight); } catch (_e) {}
    } else {
      try { graphics.setClip(0, 0, SCREEN_W, SCREEN_H); } catch (_e) {}
    }
    const base = this.transitionReverse ? 296 : 291;
    const frame = this.transitionFrame;
    for (let col = 0; col < d.FOG_COLS; col++) {
      for (let row = 0; row < d.FOG_ROWS; row++) {
        const sprite = this.transitionReverse ? base - frame : base + frame;
        try { c.drawSprite(sprite, col << 4, row << 4, graphics); } catch (_e) {}
      }
    }
    try { graphics.setClip(0, 0, SCREEN_W, SCREEN_H); } catch (_e) {}
  }

  keyPressed(keyCode) {
    if (this.transitionActive) return;
    if (keyCode === 1) this.list?.scrollDown?.();
    else if (keyCode === 2) this.list?.scrollUp?.();
    else if (keyCode === 5 || keyCode === 7 || keyCode === 15) {
      this.beginSceneTransition(true);
    } else if (keyCode === 6) {
      // Skip: cierra la escena con la transición inversa. En el prólogo
      // salta directamente al final (d.java: b = 7 -> avance -> evento 22).
      if (this.mode === 'intro') {
        this.pendingSkip = true;
        this.beginSceneTransition(true);
      } else if (this.mode === 'location') {
        this.beginSceneTransition(true);
      } else if (this.scene >= 1 && this.scene < 7) {
        this.scene = 7;
        this.sceneNeedsLoad = true;
        this.beginSceneTransition(true);
      } else if (this.scene === 7) {
        this.beginSceneTransition(true);
      }
    }
  }

  resetScreen() {
    this.scene = 0;
    this.transitionFrame = 0;
    this.transitionTime = 0;
    this.transitionActive = false;
    this.transitionReverse = false;
    this.autoAdvanceTime = 0;
    this.message = null;
    this.list = null;
    this.illustrationSprite = -1;
    this.illustrationY = 0;
    this.spriteHeight = 0;
    this.textOffsetY = 0;
    this.textAreaHeight = 0;
    this.pendingSkip = false;
    this.mode = 'idle';
    this.locationLevel = -1;
    this.visitIndex = 0;
    this.locationVisits = Object.create(null);
    this.isContinueMode = false;
    this.setTitle(getString(3), 0);
    this.setTitle('', 1);
  }
}

export default d;
