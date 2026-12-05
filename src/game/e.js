import { Font } from '../j2me/Font.js';
import * as c from '../resources/c.js';
import { SCREEN_W } from './p.js';

const BREAK_CHARS = ['\n', ' ', '-'];

export class e {
  constructor(text, width, flags, iconIds) {
    this.visible = true;
    this.iconInlineH = 0;
    this.flags = flags;
    if (flags & 1) {
      this.font = Font.getFont(64, 1, 0);
    } else {
      this.font = Font.getFont(64, 0, 8);
    }
    let iconW = 0;
    if (iconIds) {
      this.iconH = c.getSpriteData(iconIds[0], 3);
      iconW = c.getSpriteData(iconIds[0], 2);
    } else {
      this.iconH = 0;
      iconW = 0;
    }
    if (width <= iconW + 5) {
      this.iconInlineH = this.iconH;
    }
    this.iconSprites = iconIds || null;

    const lines = [];
    const lineHeight = this.font.getHeight();
    let lineIndex = 0;
    let lineStart = 0;
    // e.java:39-478. Se acumulan segmentos hasta que el siguiente ya no cabe;
    // sólo entonces se cierra la línea. Los cortes válidos son salto de línea,
    // espacio y guion (e.a = { '\n', ' ', '-' }).
    while (lineStart < text.length) {
      const avail = (this.iconInlineH + lineIndex * lineHeight >= this.iconH)
        ? width
        : width - iconW - 5;
      let pos = lineStart;
      let curX = 0;
      let done = false;
      while (!done && curX < avail) {
        let bi = 0;
        let appended = false;
        while (bi < BREAK_CHARS.length) {
          const ch = BREAK_CHARS[bi];
          let idx = text.indexOf(ch, pos);
          if (bi === 0 && idx === pos) {
            // Salto de línea explícito: cierra la línea actual (aunque vacía).
            curX = 1;
            done = true;
            break;
          }
          if (bi !== 0 && idx !== -1 && idx <= pos + 1) {
            idx = text.indexOf(ch, pos + 1);
          }
          if (idx === -1) {
            idx = text.length;
          } else if (bi !== 0 && bi !== 1) {
            idx++;
          }
          if (pos === idx) { bi++; continue; }
          const w = this.font.stringWidth(text.substring(pos, idx));
          if (curX + w > avail) { bi++; continue; }
          curX += w;
          pos = idx;
          appended = true;
          if (bi === 0) done = true;
          break;
        }
        if (done) break;
        if (!appended) done = true;
      }
      if (curX === 0) {
        // Palabra más ancha que la línea: se recorta carácter a carácter.
        let buf = '';
        let count = 0;
        let p = lineStart;
        while (p < text.length) {
          if (this.font.stringWidth(buf) < avail) {
            buf += text.charAt(p);
          } else {
            if (count > 0) {
              count--;
              buf = buf.substring(0, count);
            }
            break;
          }
          p++;
          count++;
        }
        lineStart += count;
        lines.push(buf);
      } else {
        lines.push(text.substring(lineStart, pos));
        lineStart = pos;
      }
      if (lineStart >= 0 && lineStart < text.length) {
        if (text.charAt(lineStart) === '\n') lineStart++;
        if (lineStart < text.length && text.charAt(lineStart) === ' ') lineStart++;
      }
      lineIndex++;
    }
    this.lines = lines;

    if (this.lines !== null) {
      if (flags & 2) {
        let maxW = 0;
        let h = this.iconInlineH;
        for (let i = 0; i < this.lines.length; i++) {
          const w = this.font.stringWidth(this.lines[i]);
          if (w > maxW) maxW = w;
          h += this.font.getHeight();
        }
        this.iconX = maxW > 0 ? (width - maxW - iconW - 5) >> 1 : (width - iconW - 5) >> 1;
      } else {
        this.iconX = 0;
      }
      this.textX = this.iconX + iconW + 5;
      if (this.iconSprites !== null) {
        this.iconX += c.getSpriteData(this.iconSprites[0], 4);
        this.iconY = c.getSpriteData(this.iconSprites[0], 5);
      }
    } else {
      this.iconX = 0;
      this.iconY = 0;
      this.textX = 0;
    }
    this.width = width;
    this.totalH = Math.max(
      this.lines.length * this.font.getHeight() + this.iconInlineH,
      this.iconH,
    );
  }

  draw(g, x, y) {
    g.setFont(this.font);
    const n = this.lines.length;
    let yy = this.iconInlineH;
    for (let i = 0; i < n; i++) {
      const clipped = yy < this.iconH;
      if ((this.flags & 2) === 2 && !clipped) {
        g.drawString(
          this.lines[i],
          x + (this.width >> 1),
          y + yy,
          17,
        );
      } else {
        g.drawString(
          this.lines[i],
          x + (clipped ? this.textX : 0),
          y + yy,
          20,
        );
      }
      yy += this.font.getHeight();
    }
    if (this.iconSprites !== null && this.visible) {
      c.drawSprite(this.iconSprites[0], x + this.iconX, y + this.iconY, g);
    }
  }
}
