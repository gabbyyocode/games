# Platform Fighter Game - Development Guide

A 2D platform-fighting game inspired by Super Smash Bros., built with **HTML5, JavaScript, and Phaser 3**.

## Project Overview

This game is being built incrementally in stages. Each stage adds new features and is fully testable before moving to the next.

### Game Features (Plan)
- ✅ **Stage 1**: Basic window, stage, gravity, and test character
- 📋 **Stage 2**: Player movement, jumping, double-jumping, and collision
- 📋 **Stage 3**: Combat system with attacks, knockback, and damage
- 📋 **Stage 4**: Platform-fighter rules (stocks, respawning, blast zones)
- 📋 **Stage 5**: Second player with separate controls
- 📋 **Stage 6**: Menus, HUD, and polish
- 📋 **Stage 7**: Testing and cleanup

---

## Installation & Setup

### Prerequisites
- Node.js (v18+)
- npm

### Install Dependencies
```bash
cd C:\Users\gabri\Documents\github
npm install
```

Phaser 3 is already included in `package.json`.

---

## Running the Game

### Stage 1: Basic Window & Physics (Current)

**Option A: Standalone HTML (Fastest)**
1. Open `platform-fighter-stage1.html` directly in your browser
2. You should see a blue rectangle fall from the top and land on a gray platform
3. The game window is **800x600** with gravity enabled

**Option B: Via Dev Server**
1. Start the Vite dev server:
   ```bash
   npm run dev
   ```
2. The server will start on `http://localhost:5174`
3. Navigate to `platform-fighter-stage1.html` in your browser

### What to Test in Stage 1
✅ **Blue robot falls** - Gravity should pull it downward  
✅ **Landing on platform** - Robot should land on the gray platform and stop  
✅ **Physics working** - Robot has a slight bounce and settles  

---

## Project Structure

```
C:\Users\gabri\Documents\github\
├── platform-fighter-stage1.html     ← Current stage (standalone test)
├── src/
│   ├── PlatformFighter.tsx          ← React wrapper (future integration)
│   ├── PlatformFighter.css          ← Styling
│   └── ... (other games)
├── package.json
├── README.md
└── PLATFORM_FIGHTER_README.md       ← This file
```

---

## Keyboard Controls (Future Stages)

**Player 1:**
- `A` / `D` - Move left / right
- `W` - Jump
- `F` - Light attack
- `G` - Heavy attack
- `S` - Shield

**Player 2:**
- Left / Right Arrow - Move
- Up Arrow - Jump
- `K` - Light attack
- `L` - Heavy attack
- Down Arrow - Shield

**Global:**
- `Esc` - Pause
- `R` - Restart

---

## Development Notes

### Stage 1 Implementation Details

**File:** `platform-fighter-stage1.html`

**Key Systems:**
1. **Game Window** - 800×600 pixels with Phaser's arcade physics
2. **Camera** - Bounds set to match world size
3. **Stage** - Gray rectangular platform (600×100) at y=500
4. **Blast Zones** - Semi-transparent red boundaries at x=-50 and x=850 (off-stage areas)
5. **Test Character** - Blue rectangle (40×60) with physics body
6. **Gravity** - 500 pixels/sec² (standard for platformers)
7. **Physics Settings:**
   - Bounce: 0.2 (slight bounce on landing)
   - Drag: 0.1 (air resistance)
   - Max velocity: 300 (horizontal), 500 (vertical)

### Why These Values?
- **Gravity (500)** - Feels natural for 60 FPS. Faster gravity = more "weighty" feeling
- **Bounce (0.2)** - Just enough to feel responsive without being bouncy
- **Drag (0.1)** - Slight air resistance for arcade feel
- **Max velocity** - Prevents over-acceleration, makes controls predictable

---

## Next Step: Stage 2 (Movement & Jumping)

When ready, the next stage will add:
- **Keyboard input** for A/D (left/right movement)
- **Ground detection** (to know if player can jump)
- **Jump mechanics** (W key to jump, one jump + air jump possible)
- **Double-jump** (second jump in air)
- **Horizontal air control** (move left/right while in the air)

The Stage 2 file will be created as `platform-fighter-stage2.html` and will build on this foundation.

---

## Troubleshooting

### "Blue robot doesn't fall"
- Check that gravity is enabled in physics config: `gravity: { x: 0, y: 500 }`
- Verify the robot is not colliding with something above

### "Robot falls through platform"
- Ensure platform is added to a static physics group
- Verify collision is registered: `this.physics.add.collider(testPlayer, platformBody)`

### Game won't load
- Check browser console (F12) for errors
- Verify Phaser CDN is reachable (or install locally)
- Clear browser cache

---

## Code Comments & Structure

The code is organized with clear sections:
1. **Scene Constructor** - Initialize the scene
2. **Create Method** - Build world, add sprites, set up physics
3. **Update Method** - Game loop logic
4. **Game Config** - Phaser configuration
5. **Game Instance** - Create and run the game

Each stage file is self-contained and includes inline comments explaining important systems.

---

## Resources

- **Phaser 3 Docs**: https://newdocs.phaser.io/
- **Arcade Physics Guide**: https://newdocs.phaser.io/docs/3.55.0/Phaser.Physics.Arcade.ArcadePhysics
- **Platform Fighter Mechanics**: https://www.ssbwiki.com/Physics

---

## Questions?

If a stage doesn't work as expected:
1. Open browser DevTools (F12)
2. Check the Console for error messages
3. Verify all files are in the correct location
4. Try reloading the page (Ctrl+F5 for hard refresh)

---

**Last Updated:** Stage 1 (Basic Window & Physics)  
**Next Stage:** Stage 2 (Movement & Jumping)
