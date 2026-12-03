(() => {
  const SKINS = [
    { name: 'Porcelain', color: '#f6dcc8' },
    { name: 'Light', color: '#e8b998' },
    { name: 'Tan', color: '#c68b5c' },
    { name: 'Brown', color: '#8d5a3a' },
    { name: 'Deep', color: '#5a3825' },
    { name: 'Ruddy Dwarf', color: '#d08a6a' },
    { name: 'Elf Pale', color: '#e9e4f0' },
    { name: 'Orc Green', color: '#6f9c4a' },
    { name: 'Tiefling Crimson', color: '#b03a48' },
    { name: 'Drow Slate Blue', color: '#5a6a8f' },
  ];
  const HAIR_STYLES = ['Short', 'Long', 'Ponytail', 'Bald', 'Hooded'];
  const HAIR_COLORS = [
    { name: 'Black', color: '#1c1a1f' },
    { name: 'Brown', color: '#6b4226' },
    { name: 'Blonde', color: '#e0c068' },
    { name: 'Red', color: '#b5401f' },
    { name: 'Silver', color: '#c9ccd6' },
    { name: 'Arcane Blue', color: '#3f7bff' },
  ];
  const OUTFITS = [
    { name: 'Crimson', color: '#b8403c' },
    { name: 'Blue', color: '#3b6fb6' },
    { name: 'Green', color: '#3f8a4f' },
    { name: 'Purple', color: '#7a4fb0' },
    { name: 'Gold', color: '#d4a017' },
    { name: 'Black', color: '#2b2b33' },
    { name: 'White', color: '#e4e4ea' },
    { name: 'Teal', color: '#2a9d9d' },
  ];
  const DEFAULT = { skinColor: '#e8b998', hairStyle: 'Short', hairColor: '#6b4226', outfitColor: '#3b6fb6' };
  const HEX = /^#[0-9a-f]{6}$/i;

  // Returns a safe appearance object, filling anything missing or invalid from DEFAULT.
  function sanitize(a) {
    a = a || {};
    return {
      skinColor: HEX.test(a.skinColor) ? a.skinColor : DEFAULT.skinColor,
      hairStyle: HAIR_STYLES.includes(a.hairStyle) ? a.hairStyle : DEFAULT.hairStyle,
      hairColor: HEX.test(a.hairColor) ? a.hairColor : DEFAULT.hairColor,
      outfitColor: HEX.test(a.outfitColor) ? a.outfitColor : DEFAULT.outfitColor,
    };
  }

  // f < 0 darkens toward black, f > 0 lightens toward white.
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const t = f < 0 ? 0 : 255, k = Math.abs(f);
    const ch = (v) => Math.round(v + (t - v) * k);
    return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => ch(v).toString(16).padStart(2, '0')).join('');
  }

  // Draws a 16x16 pixel-art character into a size x size box whose top-left is (x, y).
  function drawPlayerSprite(ctx, x, y, size, appearance, direction) {
    const a = sanitize(appearance);
    const u = size / 16;
    const flip = direction === 'right';
    const view = direction === 'up' ? 'up' : direction === 'down' ? 'down' : 'side';
    const R = (c, gx, gy, w, h) => {
      ctx.fillStyle = c;
      const fx = flip ? 16 - gx - w : gx;
      ctx.fillRect(Math.round(x + fx * u), Math.round(y + gy * u), Math.ceil(w * u), Math.ceil(h * u));
    };
    const skin = a.skinColor, outfit = a.outfitColor, hair = a.hairColor;
    const outfitD = shade(outfit, -0.25), hairD = shade(hair, -0.25);
    const dark = '#1b1b24', pants = '#33303f', boots = '#231f2b';
    const style = a.hairStyle;

    R('rgba(0,0,0,0.25)', 4, 15, 8, 1);
    if (view === 'side') {
      R(pants, 6, 13, 4, 1);
      R(boots, 6, 14, 4, 1);
      R(outfit, 6, 9, 4, 4);
      R(outfitD, 6, 12, 4, 1);
      R(outfitD, 7, 9, 2, 3);
      R(skin, 7, 12, 2, 1);
      R(skin, 5, 3, 6, 6);
      R(shade(skin, -0.18), 4, 6, 1, 1);
      R(dark, 6, 6, 1, 1);
      if (style === 'Short') { R(hair, 5, 2, 6, 2); R(hair, 8, 4, 3, 3); }
      else if (style === 'Long') { R(hair, 5, 2, 6, 2); R(hair, 8, 4, 3, 6); }
      else if (style === 'Ponytail') { R(hair, 5, 2, 6, 2); R(hair, 8, 4, 2, 2); R(hair, 10, 5, 2, 4); R(hairD, 10, 8, 2, 1); }
      else if (style === 'Hooded') { R(outfit, 5, 2, 6, 2); R(outfit, 8, 4, 3, 5); R(outfitD, 5, 3, 6, 1); }
      return;
    }

    R(pants, 5, 13, 3, 2);
    R(pants, 8, 13, 3, 2);
    R(boots, 5, 14, 3, 1);
    R(boots, 8, 14, 3, 1);
    R(outfit, 5, 9, 6, 4);
    R(outfitD, 5, 12, 6, 1);
    R(outfitD, 4, 9, 1, 3);
    R(outfitD, 11, 9, 1, 3);
    R(skin, 4, 12, 1, 1);
    R(skin, 11, 12, 1, 1);
    R(skin, 5, 3, 6, 6);

    if (view === 'down') {
      R(dark, 6, 6, 1, 1);
      R(dark, 9, 6, 1, 1);
      if (style === 'Short') { R(hair, 5, 2, 6, 2); R(hair, 5, 4, 1, 1); R(hair, 10, 4, 1, 1); }
      else if (style === 'Long') { R(hair, 5, 2, 6, 2); R(hair, 5, 4, 1, 6); R(hair, 10, 4, 1, 6); }
      else if (style === 'Ponytail') { R(hair, 5, 2, 6, 2); R(hair, 5, 4, 1, 1); R(hair, 10, 4, 1, 1); R(hair, 11, 4, 1, 4); R(hairD, 11, 8, 1, 1); }
      else if (style === 'Hooded') { R(outfit, 4, 2, 8, 2); R(outfit, 4, 4, 1, 5); R(outfit, 11, 4, 1, 5); R(outfitD, 5, 3, 6, 1); R(outfitD, 4, 9, 8, 1); }
    } else {
      if (style === 'Short') R(hair, 5, 2, 6, 6);
      else if (style === 'Long') R(hair, 5, 2, 6, 8);
      else if (style === 'Ponytail') { R(hair, 5, 2, 6, 5); R(hair, 7, 7, 2, 4); R(hairD, 7, 10, 2, 1); }
      else if (style === 'Hooded') { R(outfit, 4, 2, 8, 7); R(outfitD, 5, 8, 6, 1); }
    }
  }

  window.Sprite = { SKINS, HAIR_STYLES, HAIR_COLORS, OUTFITS, DEFAULT, sanitize, drawPlayerSprite };
  window.drawPlayerSprite = drawPlayerSprite;
})();
