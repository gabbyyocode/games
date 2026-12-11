import React, { useEffect, useRef, useState } from "react";
import Phaser from "phaser";
import "./PlatformFighter.css";

type GameMode = "title" | "playing" | "paused" | "winner";
type BotDifficulty = "easy" | "normal" | "hard";

type FighterInput = {
  left: Phaser.Input.Keyboard.Key;
  right: Phaser.Input.Keyboard.Key;
  jump: Phaser.Input.Keyboard.Key;
  light: Phaser.Input.Keyboard.Key;
  heavy: Phaser.Input.Keyboard.Key;
  shield: Phaser.Input.Keyboard.Key;
  aerial: Phaser.Input.Keyboard.Key;
  dodge: Phaser.Input.Keyboard.Key;
  grab: Phaser.Input.Keyboard.Key;
};

type AttackConfig = {
  damage: number;
  knockback: number;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  duration: number;
  cooldown: number;
};

type FighterSkin = {
  id: string;
  name: string;
  body: number;
  accent: number;
};

type FighterCharacter = {
  id: string;
  name: string;
  description: string;
  body: number;
  accent: number;
  silhouette: "robot" | "ninja";
};

const fighterCharacters: FighterCharacter[] = [
  {
    id: "blue-bot",
    name: "Blue Bot",
    description: "Compact arena robot",
    body: 0x4d91ff,
    accent: 0x77bfff,
    silhouette: "robot",
  },
  {
    id: "red-ninja",
    name: "Red Ninja",
    description: "Masked rooftop runner",
    body: 0xff4f66,
    accent: 0xffa54f,
    silhouette: "ninja",
  },
];

const fighterSkins: Record<1 | 2, FighterSkin[]> = {
  1: [
    { id: "blue-core", name: "Blue Core", body: 0x4d91ff, accent: 0x77bfff },
    { id: "solar-shell", name: "Solar Shell", body: 0xf08a38, accent: 0xffd166 },
    { id: "moss-armor", name: "Moss Armor", body: 0x438b69, accent: 0xa5d66f },
    { id: "violet-arc", name: "Violet Arc", body: 0x805ad5, accent: 0xd5a6ff },
  ],
  2: [
    { id: "red-wrap", name: "Red Wrap", body: 0xff4f66, accent: 0xffa54f },
    { id: "ice-mask", name: "Ice Mask", body: 0x48a9b8, accent: 0xc3f4ff },
    { id: "ember-cloak", name: "Ember Cloak", body: 0xb64d34, accent: 0xffca65 },
    { id: "jade-runner", name: "Jade Runner", body: 0x347a58, accent: 0x91e2ad },
  ],
};

type PlatformPiece = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

type StageDefinition = {
  id: string;
  name: string;
  sky: number;
  accent: number;
  platform: number;
  platforms: [number, number, number, number][];
  decoration: "skyline" | "canopy" | "magma";
};

const stageDefinitions: StageDefinition[] = [
  {
    id: "skyline",
    name: "Skyline Swap",
    sky: 0x182548,
    accent: 0x77d6e8,
    platform: 0x59617f,
    platforms: [[400, 520, 600, 100], [270, 370, 160, 22], [530, 370, 160, 22]],
    decoration: "skyline",
  },
  {
    id: "canopy",
    name: "Canopy Lab",
    sky: 0x173b38,
    accent: 0xa5d66f,
    platform: 0x527b5c,
    platforms: [[400, 520, 600, 100], [300, 410, 180, 22], [500, 330, 160, 22]],
    decoration: "canopy",
  },
  {
    id: "magma",
    name: "Magma Works",
    sky: 0x41232b,
    accent: 0xffa54f,
    platform: 0x7f4a48,
    platforms: [[400, 520, 600, 100], [265, 400, 170, 22], [535, 400, 170, 22], [400, 305, 140, 20]],
    decoration: "magma",
  },
];

class Fighter {
  scene: Phaser.Scene;
  body: Phaser.Physics.Arcade.Image;
  face: Phaser.GameObjects.Container;
  playerNumber: 1 | 2;
  name: string;
  characterId: string;
  input: FighterInput;
  spawnX: number;
  spawnY: number;
  damage = 0;
  stocks = 3;
  jumps = 0;
  facing = 1;
  attacking = false;
  shielding = false;
  dodging = false;
  hitStun = 0;
  cooldownUntil = 0;
  invulnerableUntil = 0;
  dodgeUntil = 0;
  dead = false;
  hitbox?: Phaser.GameObjects.Zone;
  attackId = 0;
  activeAttackDamage = 0;
  activeAttackKnockback = 1;
  skinId: string;

  constructor(
    scene: Phaser.Scene,
    playerNumber: 1 | 2,
    characterId: string,
    x: number,
    y: number,
    skin: FighterSkin,
  ) {
    this.scene = scene;
    this.playerNumber = playerNumber;
    this.spawnX = x;
    this.spawnY = y;
    this.characterId = "";
    this.name = "";
    this.skinId = skin.id;
    this.setCharacter(characterId, skin);
    this.body = scene.physics.add.image(x, y, this.textureKey()).setDepth(10);
    this.body.setDisplaySize(48, 64);
    this.body.setCollideWorldBounds(false);
    this.body.setMaxVelocity(300, 900);
    this.body.setDragX(900);
    this.body.setBounce(0);
    this.body.setSize(34, 58);
    this.body.setOffset(7, 6);

    this.face = scene.add.container(x, y).setVisible(false);
    this.facing = playerNumber === 1 ? 1 : -1;

    const keyboard = scene.input.keyboard!;
    this.input =
      playerNumber === 1
        ? {
            left: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
            right: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
            jump: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
            light: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.F),
            heavy: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.G),
            shield: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
            aerial: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.C),
            dodge: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.V),
            grab: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.H),
          }
        : {
            left: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
            right: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
            jump: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
            light: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.K),
            heavy: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.L),
            shield: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
            aerial: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.N),
            dodge: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.M),
            grab: keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.O),
          };
  }

  textureKey() {
    return `fighter-${this.playerNumber}-${this.characterId}-${this.skinId}`;
  }

  createSkinTexture(characterId: string, skin: FighterSkin) {
    const key = `fighter-${this.playerNumber}-${characterId}-${skin.id}`;
    if (this.scene.textures.exists(key)) return;
    const canvas = document.createElement("canvas");
    canvas.width = 48;
    canvas.height = 64;
    const context = canvas.getContext("2d")!;
    const character = fighterCharacters.find((option) => option.id === characterId) ?? fighterCharacters[0];
    const color = `#${skin.body.toString(16).padStart(6, "0")}`;
    const accent = `#${skin.accent.toString(16).padStart(6, "0")}`;

    context.fillStyle = "#1b1e35";
    if (character.silhouette === "robot") {
      context.fillRect(4, 29, 9, 27);
      context.fillRect(35, 29, 9, 27);
      context.fillStyle = color;
      context.fillRect(9, 15, 30, 47);
      context.fillStyle = accent;
      context.fillRect(11, 2, 26, 18);
      context.fillRect(12, 35, 24, 9);
      context.fillStyle = "#e8f0ff";
      context.fillRect(15, 8, 6, 5);
      context.fillRect(27, 8, 6, 5);
      context.fillStyle = "#1b1e35";
      context.fillRect(17, 9, 2, 3);
      context.fillRect(29, 9, 2, 3);
      context.fillStyle = accent;
      context.fillRect(19, 37, 10, 5);
    } else {
      context.fillStyle = color;
      context.fillRect(12, 18, 24, 43);
      context.fillRect(9, 28, 30, 13);
      context.fillStyle = accent;
      context.fillRect(9, 5, 30, 13);
      context.fillRect(12, 18, 24, 5);
      context.fillStyle = "#e8f0ff";
      context.fillRect(16, 10, 5, 4);
      context.fillRect(27, 10, 5, 4);
      context.fillStyle = "#1b1e35";
      context.fillRect(17, 11, 2, 2);
      context.fillRect(28, 11, 2, 2);
      context.fillStyle = color;
      context.fillRect(4, 28, 8, 27);
      context.fillRect(36, 28, 8, 27);
      context.fillStyle = accent;
      context.beginPath();
      context.moveTo(12, 19);
      context.lineTo(39, 19);
      context.lineTo(32, 32);
      context.lineTo(24, 27);
      context.lineTo(17, 35);
      context.closePath();
      context.fill();
    }

    if (character.silhouette === "robot") {
      context.fillStyle = accent;
      context.fillRect(5, 59, 12, 5);
      context.fillRect(31, 59, 12, 5);
    } else {
      context.fillStyle = accent;
      context.fillRect(7, 57, 14, 6);
      context.fillRect(28, 57, 14, 6);
      context.fillRect(34, 20, 12, 5);
    }

    this.scene.textures.addCanvas(key, canvas);
  }

  setCharacter(characterId: string, skin = fighterSkins[this.playerNumber][0]) {
    const character = fighterCharacters.find((option) => option.id === characterId);
    if (!character) return;
    this.characterId = character.id;
    this.name = character.name;
    this.skinId = skin.id;
    this.createSkinTexture(character.id, skin);
    if (this.body) this.body.setTexture(this.textureKey());
  }

  setSkin(skinId: string) {
    const skin = fighterSkins[this.playerNumber].find((option) => option.id === skinId);
    if (!skin || skin.id === this.skinId) return;
    this.createSkinTexture(this.characterId, skin);
    this.skinId = skin.id;
    this.body.setTexture(this.textureKey());
  }

  get physicsBody() {
    return this.body.body as Phaser.Physics.Arcade.Body;
  }

  get onGround() {
    return this.physicsBody.blocked.down || this.physicsBody.touching.down;
  }

  update(time: number) {
    if (this.dead) return;

    if (time < this.hitStun) {
      this.shielding = false;
      return;
    }

    const body = this.physicsBody;
    this.shielding = this.input.shield.isDown && this.onGround && time > this.dodgeUntil;

    if (this.shielding) {
      body.setAccelerationX(0);
      body.setDragX(1800);
      body.setVelocityX(body.velocity.x * 0.72);
      this.body.setAlpha(0.75);
    } else {
      this.body.setAlpha(time < this.dodgeUntil ? 0.35 : 1);
      let move = 0;
      if (this.input.left.isDown) move -= 1;
      if (this.input.right.isDown) move += 1;
      if (move !== 0) this.facing = move;

      if (time >= this.dodgeUntil) {
        const target = move * (this.onGround ? 260 : 210);
        body.setAccelerationX((target - body.velocity.x) * (this.onGround ? 12 : 3));
        body.setDragX(this.onGround ? 600 : 180);
      }
    }

    if (Phaser.Input.Keyboard.JustDown(this.input.jump)) {
      if (this.onGround) {
        this.jumps = 0;
        body.setVelocityY(-520);
        this.jumps = 1;
      } else if (this.jumps < 2) {
        body.setVelocityY(-490);
        this.jumps += 1;
        this.scene.tweens.add({
          targets: this.body,
          angle: this.facing * 12,
          duration: 100,
          yoyo: true,
        });
      }
    }

    if (this.input.shield.isDown && this.onGround && Phaser.Input.Keyboard.JustDown(this.input.dodge)) {
      this.dodging = true;
      this.dodgeUntil = time + 220;
      body.setVelocityX(this.facing * 410);
      this.scene.time.delayedCall(220, () => { this.dodging = false; });
    }

    if (this.input.shield.isDown && Phaser.Input.Keyboard.JustDown(this.input.dodge)) {
      body.setVelocityX(this.facing * 180);
      this.dodgeUntil = time + 180;
    }

    if (body.velocity.y > 0 && this.input.shield.isDown === false) {
      body.setVelocityY(Math.min(body.velocity.y + (this.onGround ? 0 : 5), 900));
    }

    const fastFallDown =
      this.playerNumber === 1
        ? this.scene.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN).isDown
        : this.scene.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.S).isDown;
    if (!this.onGround && fastFallDown && body.velocity.y > 0) {
      body.setVelocityY(Math.min(body.velocity.y + 22, 900));
    }

    if (this.onGround) this.jumps = 0;
    if (this.input.light.isDown) this.startAttack(time, this.onGround ? "light" : "aerial");
    if (this.input.heavy.isDown) this.startAttack(time, "heavy");
    if (this.input.aerial.isDown) this.startAttack(time, "aerial");
    if (this.input.grab.isDown) this.startAttack(time, "grab");

    this.body.setFlipX(this.facing < 0);
  }

  startAttack(time: number, kind: "light" | "heavy" | "aerial" | "grab") {
    if (this.attacking || time < this.cooldownUntil || time < this.hitStun) return;
    const ground = this.onGround;
    const configs: Record<string, AttackConfig> = {
      light: { damage: 5, knockback: 1, width: 58, height: 44, offsetX: 42, offsetY: 4, duration: 120, cooldown: 260 },
      heavy: { damage: 12, knockback: 1.7, width: 72, height: 58, offsetX: 48, offsetY: -3, duration: 230, cooldown: 650 },
      aerial: { damage: 8, knockback: 1.35, width: 64, height: 64, offsetX: 42, offsetY: 18, duration: 180, cooldown: 480 },
      grab: { damage: 3, knockback: 0.9, width: 48, height: 42, offsetX: 34, offsetY: 0, duration: 100, cooldown: 700 },
    };
    const config = configs[kind];
    this.activeAttackDamage = config.damage;
    this.activeAttackKnockback = config.knockback;
    this.attacking = true;
    this.cooldownUntil = time + config.cooldown;
    this.attackId += 1;
    const id = this.attackId;

    const activeHeight = kind === "aerial" ? config.height : (ground ? config.height : config.height * 0.8);
    const hitbox = this.scene.add.zone(
      this.body.x + this.facing * config.offsetX,
      this.body.y + config.offsetY,
      config.width,
      activeHeight,
    ).setDepth(20);
    this.scene.physics.add.existing(hitbox);
    this.hitbox = hitbox;

    const indicator = this.scene.add.rectangle(
      hitbox.x,
      hitbox.y,
      config.width,
      activeHeight,
      kind === "heavy" ? 0xffd166 : kind === "grab" ? 0xbda7ff : 0x78d6ff,
      0.25,
    ).setDepth(19);

    this.scene.time.delayedCall(config.duration, () => {
      if (this.attackId === id) this.attacking = false;
      hitbox.destroy();
      indicator.destroy();
      if (this.hitbox === hitbox) this.hitbox = undefined;
    });
  }

  takeHit(attacker: Fighter, damage: number, knockback: number) {
    if (this.dead) return;
    if (this.scene.game.loop.time < this.invulnerableUntil) return;

    if (this.shielding) {
      this.damage += Math.ceil(damage * 0.25);
      this.physicsBody.setVelocityX(attacker.facing * 180);
      this.hitStun = this.scene.game.loop.time + 120;
      return;
    }

    this.damage += damage;
    if (this.damage >= 200) {
      this.loseStock();
      if (this.stocks > 0) {
        this.scene.time.delayedCall(900, () => this.respawn());
      }
      return;
    }
    const direction = attacker.facing;
    const force = (250 + this.damage * 5.2) * knockback;
    this.physicsBody.setVelocity(direction * force, -force * 0.55);
    this.hitStun = this.scene.game.loop.time + 100 + Math.min(this.damage * 2, 500);
    this.scene.cameras.main.shake(80, 0.004);
  }

  isOutside() {
    return this.body.x < -80 || this.body.x > 880 || this.body.y > 690;
  }

  loseStock() {
    if (this.dead) return;
    this.dead = true;
    this.stocks -= 1;
    this.body.setVisible(false);
    this.body.disableBody(true, true);
  }

  respawn() {
    if (this.stocks <= 0) return;
    this.dead = false;
    this.damage = 0;
    this.jumps = 0;
    this.invulnerableUntil = this.scene.game.loop.time + 1400;
    this.body.enableBody(true, this.spawnX, this.spawnY, true, true);
    this.body.setVisible(true);
    this.body.setVelocity(0, 0);
  }
}

class PlatformFighterScene extends Phaser.Scene {
  mode: GameMode = "title";
  fighters: Fighter[] = [];
  stagePlatforms!: Phaser.Physics.Arcade.StaticGroup;
  background!: Phaser.GameObjects.Rectangle;
  stageDecorations: Phaser.GameObjects.GameObject[] = [];
  stageLabel!: Phaser.GameObjects.Text;
  selectedStageId = "skyline";
  selectedBackgroundId = "skyline";
  customPlatforms: PlatformPiece[] = [];
  hud!: Phaser.GameObjects.Text;
  titleText?: Phaser.GameObjects.Container;
  pauseText?: Phaser.GameObjects.Text;
  winnerText?: Phaser.GameObjects.Text;
  escKey!: Phaser.Input.Keyboard.Key;
  restartKey!: Phaser.Input.Keyboard.Key;
  botEnabled = true;
  botDifficulty: BotDifficulty = "easy";
  nextBotThink = 0;

  constructor() {
    super({ key: "PlatformFighterScene" });
  }

  create() {
    this.cameras.main.setBounds(0, 0, 800, 600);
    this.physics.world.setBounds(0, 0, 800, 600);
    this.background = this.add.rectangle(400, 300, 800, 600, 0x182548).setDepth(-10);
    this.stagePlatforms = this.physics.add.staticGroup();
    this.buildStage(this.selectedStageId);

    const keyboard = this.input.keyboard!;
    this.escKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    this.restartKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);

    this.fighters = [
      new Fighter(this, 1, "blue-bot", 300, 390, fighterSkins[1][0]),
      new Fighter(this, 2, "red-ninja", 500, 390, fighterSkins[2][0]),
    ];

    this.fighters.forEach((fighter) => this.physics.add.collider(fighter.body, this.stagePlatforms));
    this.physics.add.collider(this.fighters[0].body, this.fighters[1].body);

    this.hud = this.add.text(400, 30, "", {
      fontFamily: "Arial",
      fontSize: "22px",
      color: "#ffffff",
      align: "center",
    }).setOrigin(0.5).setDepth(100);
    this.stageLabel = this.add.text(400, 58, "", {
      fontFamily: "Arial",
      fontSize: "15px",
      color: "#dce8ff",
      align: "center",
    }).setOrigin(0.5).setDepth(100);

    this.events.on("shutdown", () => this.input.keyboard?.resetKeys());
    this.showTitle();
  }

  buildStage(backgroundId: string, customPlatforms?: PlatformPiece[]) {
    const stage = stageDefinitions.find((definition) => definition.id === backgroundId) ?? stageDefinitions[0];
    this.selectedStageId = customPlatforms ? "custom" : stage.id;
    this.selectedBackgroundId = stage.id;
    this.background.setFillStyle(stage.sky);
    this.stagePlatforms.clear(true, true);
    this.stageDecorations.forEach((decoration) => decoration.destroy());
    this.stageDecorations = [];

    const layouts: [number, number, number, number][] = customPlatforms
      ? customPlatforms.map(({ x, y, width, height }) => [x, y, width, height])
      : stage.platforms;
    for (const [x, y, width, height] of layouts) {
      const ledge = this.add.rectangle(x, y, width, height, stage.platform).setDepth(3);
      this.stagePlatforms.add(ledge);
      const edge = this.add.rectangle(x, y - height / 2 + 4, width, 5, stage.accent).setDepth(4);
      this.stageDecorations.push(edge);
    }

    if (stage.decoration === "skyline") {
      for (let index = 0; index < 12; index += 1) {
        const x = index * 76 - 10;
        const height = 80 + ((index * 37) % 120);
        const building = this.add.rectangle(x, 500 - height / 2, 54, height, 0x29365d).setDepth(-4);
        this.stageDecorations.push(building);
        for (let row = 0; row < Math.floor(height / 28); row += 1) {
          const window = this.add.rectangle(x - 12 + (row % 2) * 22, 500 - height + 18 + row * 26, 5, 9, stage.accent, 0.6).setDepth(-3);
          this.stageDecorations.push(window);
        }
      }
      for (let index = 0; index < 7; index += 1) {
        const cloud = this.add.ellipse(70 + index * 118, 110 + (index % 2) * 54, 72, 20, stage.accent, 0.16).setDepth(-2);
        this.stageDecorations.push(cloud);
      }
    } else if (stage.decoration === "canopy") {
      for (let index = 0; index < 10; index += 1) {
        const x = index * 92 - 10;
        const canopy = this.add.ellipse(x, 130 + (index % 3) * 46, 130, 90, index % 2 ? 0x2d7560 : 0x38866a, 0.72).setDepth(-3);
        const trunk = this.add.rectangle(x, 310, 18, 220, 0x584c3c, 0.6).setDepth(-2);
        this.stageDecorations.push(canopy, trunk);
      }
      for (let index = 0; index < 9; index += 1) {
        const glow = this.add.circle(50 + index * 91, 220 + (index % 2) * 54, 4, stage.accent, 0.85).setDepth(-1);
        this.stageDecorations.push(glow);
      }
    } else {
      for (let index = 0; index < 10; index += 1) {
        const rock = this.add.triangle(20 + index * 88, 490, 0, 80, 52, 0, 104, 80, 0x63363e, 0.8).setDepth(-3);
        this.stageDecorations.push(rock);
      }
      for (let index = 0; index < 8; index += 1) {
        const ember = this.add.circle(40 + index * 103, 180 + (index % 3) * 64, 3 + (index % 3), stage.accent, 0.8).setDepth(-1);
        this.stageDecorations.push(ember);
      }
    }

    const stageName = customPlatforms ? `CUSTOM ARENA • ${stage.name}` : stage.name;
    this.stageLabel?.setText(`ARENA  /  ${stageName}`);
  }

  selectStage(backgroundId: string, customPlatforms?: PlatformPiece[]) {
    this.customPlatforms = customPlatforms ?? [];
    this.buildStage(backgroundId, customPlatforms);
    for (const fighter of this.fighters) {
      if (fighter.dead) continue;
      fighter.body.setPosition(fighter.spawnX, fighter.spawnY);
      fighter.body.setVelocity(0, 0);
    }
  }

  selectSkin(player: 1 | 2, skinId: string) {
    this.fighters.find((fighter) => fighter.playerNumber === player)?.setSkin(skinId);
  }

  selectCharacter(player: 1 | 2, characterId: string) {
    const fighter = this.fighters.find((candidate) => candidate.playerNumber === player);
    if (!fighter) return;
    const skin = fighterSkins[player].find((candidate) => candidate.id === fighter.skinId) ?? fighterSkins[player][0];
    fighter.setCharacter(characterId, skin);
  }

  showTitle() {
    this.mode = "title";
    this.fighters.forEach((fighter) => fighter.body.setVelocity(0, 0));
    this.titleText?.destroy(true);
    this.winnerText?.destroy();
    this.pauseText?.destroy();
    this.hud?.setText("");
    const panel = this.add.rectangle(400, 300, 470, 120, 0x1d2442, 0.9).setDepth(200);
    const title = this.add.text(400, 278, "LOBBY READY", {
      fontFamily: "Arial",
      fontSize: "32px",
      color: "#78d6ff",
      fontStyle: "bold",
    }).setOrigin(0.5).setDepth(201);
    const subtitle = this.add.text(400, 326,
      "Choose fighters and build your arena above, then start the match.",
      {
        fontFamily: "Arial",
        fontSize: "16px",
        color: "#ffffff",
        align: "center",
        lineSpacing: 8,
      },
    ).setOrigin(0.5).setDepth(201);
    this.titleText = this.add.container(0, 0, [panel, title, subtitle]).setDepth(200);
  }

  startMatch() {
    this.titleText?.destroy(true);
    this.winnerText?.destroy();
    this.mode = "playing";
    this.fighters.forEach((fighter) => {
      fighter.damage = 0;
      fighter.stocks = 3;
      fighter.dead = false;
      fighter.body.enableBody(true, fighter.spawnX, fighter.spawnY, true, true);
      fighter.body.setVisible(true);
    });
  }

  restartMatch() {
    this.titleText?.destroy(true);
    this.pauseText?.destroy();
    this.winnerText?.destroy();
    this.startMatch();
  }

  updateBot(time: number) {
    const bot = this.fighters[1];
    if (bot.dead) return;

    const tuning = {
      easy: { reaction: 650, speed: 105, attackRange: 76, attackChance: 0.45, shieldChance: 0 },
      normal: { reaction: 350, speed: 160, attackRange: 98, attackChance: 0.7, shieldChance: 0.12 },
      hard: { reaction: 170, speed: 215, attackRange: 118, attackChance: 0.92, shieldChance: 0.3 },
    }[this.botDifficulty];
    if (time < this.nextBotThink) return;
    this.nextBotThink = time + tuning.reaction;

    const target = this.fighters[0];
    const body = bot.physicsBody;
    const dx = target.body.x - bot.body.x;
    const dy = target.body.y - bot.body.y;
    const distance = Math.abs(dx);
    bot.facing = dx >= 0 ? 1 : -1;
    bot.body.setFlipX(bot.facing < 0);

    if (time >= bot.hitStun) {
      if (distance > 90) {
        body.setAccelerationX((bot.facing * tuning.speed - body.velocity.x) * 5);
      } else if (distance < 42) {
        body.setAccelerationX((-bot.facing * tuning.speed * 0.45 - body.velocity.x) * 4);
      } else {
        body.setAccelerationX(0);
      }

      if ((bot.onGround && dy < -90) || (bot.body.y > 500 && distance > 180 && this.botDifficulty !== "easy")) {
        if (bot.jumps < 2) {
          body.setVelocityY(-500);
          bot.jumps += 1;
        }
      }

      if (!bot.onGround && body.velocity.y > 0) {
        body.setVelocityY(Math.min(body.velocity.y + 18, 900));
      }

      if (
        distance < tuning.attackRange &&
        dy > -85 &&
        dy < 100 &&
        Math.random() < tuning.attackChance
      ) {
        bot.startAttack(time, distance < 65 && this.botDifficulty !== "easy" ? "heavy" : "light");
      }

      if (
        tuning.shieldChance > 0 &&
        target.attacking &&
        distance < 80 &&
        Math.random() < tuning.shieldChance
      ) {
        bot.shielding = true;
        body.setVelocityX(0);
        this.time.delayedCall(180, () => { bot.shielding = false; });
      }
    }
  }

  update(time: number) {
    if (Phaser.Input.Keyboard.JustDown(this.restartKey)) {
      this.restartMatch();
      return;
    }

    if (Phaser.Input.Keyboard.JustDown(this.escKey) && this.mode !== "title" && this.mode !== "winner") {
      if (this.mode === "playing") {
        this.mode = "paused";
        this.pauseText = this.add.text(400, 300, "PAUSED\nEsc to resume", {
          fontFamily: "Arial",
          fontSize: "36px",
          color: "#ffffff",
          align: "center",
          backgroundColor: "#1d2442",
          padding: { x: 24, y: 18 },
        }).setOrigin(0.5).setDepth(300);
      } else {
        this.mode = "playing";
        this.pauseText?.destroy();
      }
    }

    if (this.mode === "title") {
      return;
    }
    if (this.mode === "paused" || this.mode === "winner") return;

    this.fighters.forEach((fighter) => {
      if (!(this.botEnabled && fighter.playerNumber === 2)) {
        fighter.update(time);
      }
    });
    if (this.botEnabled) this.updateBot(time);

    for (const attacker of this.fighters) {
      if (!attacker.hitbox) continue;
      const hitbox = attacker.hitbox;
      for (const defender of this.fighters) {
        if (attacker === defender || defender.dead) continue;
        if (Phaser.Geom.Intersects.RectangleToRectangle(
          hitbox.getBounds(),
          defender.body.getBounds(),
        )) {
          defender.takeHit(attacker, attacker.activeAttackDamage, attacker.activeAttackKnockback);
          hitbox.destroy();
          attacker.hitbox = undefined;
        }
      }
    }

    for (const fighter of this.fighters) {
      if (!fighter.dead && fighter.isOutside()) {
        fighter.loseStock();
        if (fighter.stocks > 0) {
          this.time.delayedCall(900, () => fighter.respawn());
        }
      }
    }

    const survivors = this.fighters.filter((fighter) => fighter.stocks > 0);
    if (survivors.length === 1) {
      this.mode = "winner";
      const winner = survivors[0];
      this.winnerText = this.add.text(400, 300,
        `${winner.name} wins!\nPress R to restart`,
        {
          fontFamily: "Arial",
          fontSize: "38px",
          color: winner.playerNumber === 1 ? "#78d6ff" : "#ff7b8b",
          align: "center",
          backgroundColor: "#1d2442",
          padding: { x: 30, y: 20 },
        },
      ).setOrigin(0.5).setDepth(300);
    }

    this.hud.setText(
      `${this.fighters[0].name}  ${this.fighters[0].damage}%   Stocks ${this.fighters[0].stocks}     ` +
      `|     ${this.fighters[1].name}${this.botEnabled ? " (Bot)" : ""}  ${this.fighters[1].damage}%   Stocks ${this.fighters[1].stocks}`,
    );
  }
}

const defaultCustomPlatforms: PlatformPiece[] = [
  { id: "platform-base", x: 400, y: 520, width: 600, height: 100 },
  { id: "platform-left", x: 270, y: 385, width: 150, height: 22 },
  { id: "platform-right", x: 530, y: 385, width: 150, height: 22 },
];

function loadCustomPlatforms(): PlatformPiece[] {
  try {
    const saved = window.localStorage.getItem("neon-rivals-custom-platforms");
    if (!saved) return defaultCustomPlatforms;
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return defaultCustomPlatforms;
    const platforms = parsed.filter((item): item is PlatformPiece =>
      typeof item === "object" &&
      item !== null &&
      typeof item.id === "string" &&
      Number.isFinite(item.x) &&
      Number.isFinite(item.y) &&
      Number.isFinite(item.width) &&
      Number.isFinite(item.height) &&
      item.width >= 40 &&
      item.height >= 12,
    ).slice(0, 12).map((platform) => ({
      ...platform,
      x: Math.max(0, Math.min(800, platform.x)),
      y: Math.max(100, Math.min(570, platform.y)),
      width: Math.max(40, Math.min(700, platform.width)),
      height: Math.max(12, Math.min(120, platform.height)),
    }));
    return platforms.length > 0 ? platforms : defaultCustomPlatforms;
  } catch (error) {
    console.warn("Could not load the saved Neon Rivals arena; using the starter layout.", error);
    return defaultCustomPlatforms;
  }
}

export const PlatformFighter: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const gameRef = useRef<Phaser.Game | null>(null);
  const [pausePressed, setPausePressed] = useState(false);
  const [lobbyOpen, setLobbyOpen] = useState(true);
  const [botMode, setBotMode] = useState(true);
  const [difficulty, setDifficulty] = useState<BotDifficulty>("easy");
  const [selectedStage, setSelectedStage] = useState("skyline");
  const [playerOneCharacter, setPlayerOneCharacter] = useState("blue-bot");
  const [playerTwoCharacter, setPlayerTwoCharacter] = useState("red-ninja");
  const [playerOneSkin, setPlayerOneSkin] = useState("blue-core");
  const [playerTwoSkin, setPlayerTwoSkin] = useState("red-wrap");
  const [customLayoutEnabled, setCustomLayoutEnabled] = useState(false);
  const [customPlatforms, setCustomPlatforms] = useState<PlatformPiece[]>(loadCustomPlatforms);
  const [sandboxOpen, setSandboxOpen] = useState(false);
  const [draggingPlatformId, setDraggingPlatformId] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem("neon-rivals-custom-platforms", JSON.stringify(customPlatforms));
    } catch (error) {
      console.warn("Could not save the custom Neon Rivals arena.", error);
    }
  }, [customPlatforms]);

  useEffect(() => {
    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      width: 800,
      height: 600,
      physics: {
        default: "arcade",
        arcade: {
          gravity: { x: 0, y: 1500 },
          debug: false,
        },
      },
      scene: PlatformFighterScene,
      parent: "platform-fighter-container",
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
    };

    gameRef.current = new Phaser.Game(config);
    return () => {
      gameRef.current?.destroy(true);
    };
  }, []);

  const pressPause = () => {
    const scene = gameRef.current?.scene.getScene("PlatformFighterScene") as PlatformFighterScene | undefined;
    if (!scene) return;
    if (scene.mode === "playing") {
      scene.mode = "paused";
      scene.pauseText = scene.add.text(400, 300, "PAUSED\nEsc to resume", {
        fontFamily: "Arial",
        fontSize: "36px",
        color: "#ffffff",
        align: "center",
        backgroundColor: "#1d2442",
        padding: { x: 24, y: 18 },
      }).setOrigin(0.5).setDepth(300);
    } else if (scene.mode === "paused") {
      scene.mode = "playing";
      scene.pauseText?.destroy();
    }
  };

  const restart = () => {
    const scene = gameRef.current?.scene.getScene("PlatformFighterScene") as PlatformFighterScene | undefined;
    if (scene) {
      scene.restartMatch();
      setLobbyOpen(false);
      setPausePressed(false);
    }
  };

  const chooseMode = (useBot: boolean) => {
    setBotMode(useBot);
    const scene = gameRef.current?.scene.getScene("PlatformFighterScene") as PlatformFighterScene | undefined;
    if (!scene) return;
    scene.botEnabled = useBot;
  };

  const changeDifficulty = (value: BotDifficulty) => {
    setDifficulty(value);
    const scene = gameRef.current?.scene.getScene("PlatformFighterScene") as PlatformFighterScene | undefined;
    if (scene) scene.botDifficulty = value;
  };

  const onDifficultyChange = (value: string) => {
    if (value === "easy" || value === "normal" || value === "hard") {
      changeDifficulty(value);
    }
  };

  const changeBackground = (backgroundId: string) => {
    setSelectedStage(backgroundId);
    const scene = gameRef.current?.scene.getScene("PlatformFighterScene") as PlatformFighterScene | undefined;
    scene?.selectStage(backgroundId, customLayoutEnabled ? customPlatforms : undefined);
  };

  const changeSkin = (player: 1 | 2, skinId: string) => {
    if (player === 1) setPlayerOneSkin(skinId);
    else setPlayerTwoSkin(skinId);
    const scene = gameRef.current?.scene.getScene("PlatformFighterScene") as PlatformFighterScene | undefined;
    scene?.selectSkin(player, skinId);
  };

  const changeCharacter = (player: 1 | 2, characterId: string) => {
    if (player === 1) setPlayerOneCharacter(characterId);
    else setPlayerTwoCharacter(characterId);
    const scene = gameRef.current?.scene.getScene("PlatformFighterScene") as PlatformFighterScene | undefined;
    scene?.selectCharacter(player, characterId);
  };

  const updatePlatforms = (nextPlatforms: PlatformPiece[]) => {
    setCustomPlatforms(nextPlatforms);
    const scene = gameRef.current?.scene.getScene("PlatformFighterScene") as PlatformFighterScene | undefined;
    if (customLayoutEnabled && !sandboxOpen) scene?.selectStage(selectedStage, nextPlatforms);
  };

  const changePlatform = (index: number, field: "x" | "y" | "width" | "height", value: number) => {
    const limits = {
      x: [0, 800],
      y: [100, 570],
      width: [40, 700],
      height: [12, 120],
    } as const;
    const [minimum, maximum] = limits[field];
    const safeValue = Math.max(minimum, Math.min(maximum, value));
    updatePlatforms(customPlatforms.map((platform, platformIndex) =>
      platformIndex === index ? { ...platform, [field]: safeValue } : platform,
    ));
  };

  const addPlatform = () => {
    if (customPlatforms.length >= 12) return;
    const id = `platform-${Date.now()}`;
    updatePlatforms([...customPlatforms, { id, x: 400, y: 330, width: 150, height: 20 }]);
  };

  const addPalettePiece = (kind: "ledge" | "bridge" | "block" | "step") => {
    if (customPlatforms.length >= 12) return;
    const pieces = {
      ledge: { width: 150, height: 20 },
      bridge: { width: 260, height: 24 },
      block: { width: 90, height: 90 },
      step: { width: 120, height: 28 },
    };
    const size = pieces[kind];
    const id = `platform-${Date.now()}`;
    updatePlatforms([...customPlatforms, { id, x: 400, y: 320, ...size }]);
    setDraggingPlatformId(id);
  };

  const dragPlatform = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingPlatformId) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 800;
    const y = ((event.clientY - rect.top) / rect.height) * 600;
    updatePlatforms(customPlatforms.map((platform) =>
      platform.id === draggingPlatformId
        ? {
            ...platform,
            x: Math.round(Math.max(0, Math.min(800, x)) / 10) * 10,
            y: Math.round(Math.max(100, Math.min(570, y)) / 10) * 10,
          }
        : platform,
    ));
  };

  const removePlatform = (index: number) => {
    if (customPlatforms.length <= 1) return;
    updatePlatforms(customPlatforms.filter((_, platformIndex) => platformIndex !== index));
  };

  const toggleCustomLayout = (enabled: boolean) => {
    setCustomLayoutEnabled(enabled);
    const scene = gameRef.current?.scene.getScene("PlatformFighterScene") as PlatformFighterScene | undefined;
    scene?.selectStage(selectedStage, enabled ? customPlatforms : undefined);
  };

  const closeSandbox = (useCustomArena: boolean) => {
    setCustomLayoutEnabled(useCustomArena);
    setSandboxOpen(false);
    setDraggingPlatformId(null);
    const scene = gameRef.current?.scene.getScene("PlatformFighterScene") as PlatformFighterScene | undefined;
    scene?.selectStage(selectedStage, useCustomArena ? customPlatforms : undefined);
  };

  const startMatch = () => {
    const scene = gameRef.current?.scene.getScene("PlatformFighterScene") as PlatformFighterScene | undefined;
    if (!scene) return;
    scene.botEnabled = botMode;
    scene.botDifficulty = difficulty;
    scene.selectCharacter(1, playerOneCharacter);
    scene.selectCharacter(2, playerTwoCharacter);
    scene.selectSkin(1, playerOneSkin);
    scene.selectSkin(2, playerTwoSkin);
    scene.selectStage(selectedStage, customLayoutEnabled ? customPlatforms : undefined);
    scene.startMatch();
    setLobbyOpen(false);
  };

  const returnToLobby = () => {
    const scene = gameRef.current?.scene.getScene("PlatformFighterScene") as PlatformFighterScene | undefined;
    scene?.showTitle();
    setLobbyOpen(true);
    setPausePressed(false);
  };

  return (
    <div className="platform-fighter-wrapper">
      {sandboxOpen ? (
        <section className="platform-sandbox" aria-labelledby="sandbox-title">
          <header className="platform-sandbox-header">
            <div>
              <p className="platform-fighter-kicker">ARENA WORKSHOP</p>
              <h2 id="sandbox-title">Sandbox builder</h2>
              <p>Pick a piece, then drag it around the build area. Layout saves automatically in this browser.</p>
            </div>
            <div className="platform-sandbox-header-actions">
              <button type="button" className="platform-fighter-button" onClick={() => closeSandbox(customLayoutEnabled)}>
                Back to lobby
              </button>
              <button
                type="button"
                className="platform-fighter-button platform-start-button"
                onClick={() => closeSandbox(true)}
              >
                Save arena &amp; return
              </button>
            </div>
          </header>

          <div className="platform-sandbox-layout">
            <aside className="platform-parts-palette" aria-label="Platform parts">
              <h3>Parts bin</h3>
              <p>Click a piece, then drag it into position.</p>
              <button type="button" onClick={() => addPalettePiece("ledge")} disabled={customPlatforms.length >= 12}>
                <span className="palette-piece palette-ledge" /> Small ledge
              </button>
              <button type="button" onClick={() => addPalettePiece("bridge")} disabled={customPlatforms.length >= 12}>
                <span className="palette-piece palette-bridge" /> Long bridge
              </button>
              <button type="button" onClick={() => addPalettePiece("block")} disabled={customPlatforms.length >= 12}>
                <span className="palette-piece palette-block" /> Solid block
              </button>
              <button type="button" onClick={() => addPalettePiece("step")} disabled={customPlatforms.length >= 12}>
                <span className="palette-piece palette-step" /> Step platform
              </button>
              <button type="button" className="palette-reset" onClick={() => updatePlatforms(defaultCustomPlatforms)}>
                Reset layout
              </button>
              <span className="palette-count">{customPlatforms.length} / 12 pieces</span>
            </aside>

            <div className={`sandbox-build-area sandbox-${selectedStage}`} aria-label="Arena construction area">
              <div className="sandbox-background-label">{stageDefinitions.find((stage) => stage.id === selectedStage)?.name}</div>
              <div className="sandbox-blast-line" aria-hidden="true" />
              <div
                className="sandbox-platform-surface"
                onPointerDown={(event) => {
                  const platformElement = (event.target as HTMLElement).closest<HTMLElement>("[data-platform-id]");
                  const platformId = platformElement?.dataset.platformId;
                  if (platformId) {
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setDraggingPlatformId(platformId);
                  }
                }}
                onPointerMove={dragPlatform}
                onPointerUp={() => setDraggingPlatformId(null)}
                onPointerCancel={() => setDraggingPlatformId(null)}
              >
                {customPlatforms.map((platform) => (
                  <button
                    type="button"
                    key={platform.id}
                    data-platform-id={platform.id}
                    className={`sandbox-platform-piece ${platform.height >= 50 ? "is-block" : ""} ${draggingPlatformId === platform.id ? "is-dragging" : ""}`}
                    style={{
                      left: `${platform.x / 8}%`,
                      top: `${platform.y / 6}%`,
                      width: `${platform.width / 8}%`,
                      height: `${platform.height / 6}%`,
                    }}
                    aria-label={`Move platform at X ${platform.x}, Y ${platform.y}`}
                    title="Drag to move"
                    onClick={() => setDraggingPlatformId(platform.id)}
                  />
                ))}
                <div className="sandbox-start-marker">FIGHT AREA</div>
              </div>
            </div>
          </div>

          <footer className="platform-sandbox-footer">
            <span>Drag pieces to move them • Use the lobby editor to fine-tune position and size • Max 12 pieces</span>
            <button type="button" className="platform-fighter-button platform-start-button" onClick={() => closeSandbox(true)}>
              Use this arena
            </button>
          </footer>
        </section>
      ) : lobbyOpen ? (
      <section className="platform-fighter-lobby" aria-labelledby="fighter-lobby-title">
        <div className="platform-fighter-lobby-heading">
          <div>
            <p className="platform-fighter-kicker">MATCH SETUP</p>
            <h2 id="fighter-lobby-title">Build your matchup</h2>
            <p>Pick fighters and a backdrop, customize the platforms, then start.</p>
          </div>
          <button onClick={onBack} className="platform-fighter-button">Back to games</button>
        </div>

        <div className="platform-fighter-lobby-grid">
          {[1, 2].map((player) => {
            const playerNumber = player as 1 | 2;
            const selectedCharacter = fighterCharacters.find((character) =>
              character.id === (playerNumber === 1 ? playerOneCharacter : playerTwoCharacter),
            ) ?? fighterCharacters[0];
            const selectedSkinId = playerNumber === 1 ? playerOneSkin : playerTwoSkin;
            return (
              <fieldset className={`fighter-choice fighter-choice-p${playerNumber}`} key={playerNumber}>
                <legend>{playerNumber === 1 ? "Player 1" : "Player 2"}</legend>
                <div
                  className="fighter-preview"
                  style={{
                    "--fighter-color": `#${fighterSkins[playerNumber].find((skin) => skin.id === selectedSkinId)?.body.toString(16).padStart(6, "0")}`,
                    "--fighter-accent": `#${fighterSkins[playerNumber].find((skin) => skin.id === selectedSkinId)?.accent.toString(16).padStart(6, "0")}`,
                  } as React.CSSProperties}
                  aria-hidden="true"
                >
                  <span className="fighter-preview-head" />
                  <span className={`fighter-preview-body ${selectedCharacter.silhouette}`} />
                </div>
                <label className="platform-fighter-select">
                  Fighter
                  <select
                    value={playerNumber === 1 ? playerOneCharacter : playerTwoCharacter}
                    onChange={(event) => changeCharacter(playerNumber, event.target.value)}
                  >
                    {fighterCharacters.map((character) => (
                      <option key={character.id} value={character.id}>{character.name}</option>
                    ))}
                  </select>
                </label>
                <p className="fighter-choice-description">{selectedCharacter.description}</p>
                <label className="platform-fighter-select">
                  Look
                  <select
                    value={selectedSkinId}
                    onChange={(event) => changeSkin(playerNumber, event.target.value)}
                  >
                    {fighterSkins[playerNumber].map((skin) => (
                      <option key={skin.id} value={skin.id}>{skin.name}</option>
                    ))}
                  </select>
                </label>
              </fieldset>
            );
          })}

          <fieldset className="arena-choice">
            <legend>Backdrop &amp; match</legend>
            <label className="platform-fighter-select">
              Background
              <select value={selectedStage} onChange={(event) => changeBackground(event.target.value)}>
                {stageDefinitions.map((stage) => <option key={stage.id} value={stage.id}>{stage.name}</option>)}
              </select>
            </label>
            <div className="match-mode-options" role="group" aria-label="Match mode">
              <button
                type="button"
                aria-pressed={botMode}
                className={`platform-fighter-button ${botMode ? "is-selected" : ""}`}
                onClick={() => chooseMode(true)}
              >
                1 Player vs Bot
              </button>
              <button
                type="button"
                aria-pressed={!botMode}
                className={`platform-fighter-button ${!botMode ? "is-selected" : ""}`}
                onClick={() => chooseMode(false)}
              >
                2 Players
              </button>
            </div>
            <label className="platform-fighter-select">
              Bot difficulty
              <select
                value={difficulty}
                disabled={!botMode}
                onChange={(event) => onDifficultyChange(event.target.value)}
              >
                <option value="easy">Easy</option>
                <option value="normal">Normal</option>
                <option value="hard">Hard</option>
              </select>
            </label>
          </fieldset>
        </div>

        <section className="custom-arena-editor" aria-labelledby="custom-arena-title">
          <div className="custom-arena-heading">
            <div>
              <h3 id="custom-arena-title">Make a custom arena</h3>
              <p>Go to the sandbox to place platform pieces, then save your arena.</p>
            </div>
            <label className="custom-arena-toggle">
              <input
                type="checkbox"
                checked={customLayoutEnabled}
                onChange={(event) => toggleCustomLayout(event.target.checked)}
              />
              Use my layout
            </label>
          </div>
          <button type="button" className="platform-fighter-button platform-open-sandbox" onClick={() => setSandboxOpen(true)}>
            Open sandbox builder
          </button>
          <details className="custom-layout-details">
            <summary>Fine-tune platform dimensions</summary>
          <div className="custom-platform-list">
            {customPlatforms.map((platform, index) => (
              <div className="custom-platform-row" key={platform.id}>
                <strong>Platform {index + 1}</strong>
                {([
                  ["x", "Center X", 0, 800],
                  ["y", "Center Y", 100, 570],
                  ["width", "Width", 40, 700],
                  ["height", "Height", 12, 120],
                ] as const).map(([field, label, min, max]) => (
                  <label className="custom-platform-number" key={field}>
                    {label}
                    <input
                      type="number"
                      min={min}
                      max={max}
                      value={platform[field]}
                      onChange={(event) => changePlatform(index, field, Number(event.target.value))}
                    />
                  </label>
                ))}
                <button
                  type="button"
                  className="platform-fighter-button platform-remove-button"
                  disabled={customPlatforms.length <= 1}
                  onClick={() => removePlatform(index)}
                  aria-label={`Remove platform ${index + 1}`}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
          <div className="custom-arena-actions">
            <button
              type="button"
              className="platform-fighter-button"
              onClick={addPlatform}
              disabled={customPlatforms.length >= 12}
            >
              {customPlatforms.length >= 12 ? "Maximum 12 platforms" : "Add platform"}
            </button>
            <button type="button" className="platform-fighter-button" onClick={() => updatePlatforms(defaultCustomPlatforms)}>
              Reset layout
            </button>
          </div>
          </details>
        </section>

        <div className="platform-fighter-match-actions">
          <button type="button" className="platform-fighter-button platform-start-button" onClick={startMatch}>
            Start match
          </button>
        </div>
      </section>
      ) : (
        <div className="platform-fighter-match-toolbar">
          <button type="button" className="platform-fighter-button" onClick={returnToLobby}>Change setup</button>
          <button
            type="button"
            className="platform-fighter-button"
            onClick={() => {
              setPausePressed((value) => !value);
              pressPause();
            }}
          >
            {pausePressed ? "Resume" : "Pause"}
          </button>
          <button type="button" className="platform-fighter-button" onClick={restart}>Restart match</button>
        </div>
      )}
      <div id="platform-fighter-container" className={`platform-fighter-container ${sandboxOpen ? "is-hidden" : ""}`}></div>
    </div>
  );
};

export default PlatformFighter;
