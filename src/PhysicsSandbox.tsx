import React, { useEffect, useRef, useState } from "react";
import Phaser from "phaser";
import {
  sandboxMaterials,
  sandboxTools,
  type SandboxMaterial,
  type SandboxSavedEntity,
  type SandboxToolId,
} from "./sandboxData";
import "./PhysicsSandbox.css";

const SANDBOX_WIDTH = 1800;
const SANDBOX_HEIGHT = 1000;
const SCENE_STORAGE_KEY = "little-world-physics-sandbox-v1";

type SandboxMode = "running" | "paused";

class PhysicsSandboxScene extends Phaser.Scene {
  entities!: Phaser.Physics.Arcade.Group;
  platforms!: Phaser.Physics.Arcade.StaticGroup;
  waterZone!: Phaser.Geom.Rectangle;
  tool: SandboxToolId = "grab";
  selected?: Phaser.Physics.Arcade.Image;
  dragging?: Phaser.Physics.Arcade.Image;
  dragStart?: SandboxSavedEntity[];
  cameraPan?: { x: number; y: number; scrollX: number; scrollY: number };
  mode: SandboxMode = "running";
  speed = 1;
  undoStack: SandboxSavedEntity[][] = [];
  redoStack: SandboxSavedEntity[][] = [];
  statusMessage = "Click an item to spawn it. Drag objects to experiment.";
  onStatus?: (message: string) => void;
  onSelection?: (name: string) => void;
  pointerMarker!: Phaser.GameObjects.Arc;
  waterLabel!: Phaser.GameObjects.Text;
  botDirection = 1;
  botThinkAt = 0;
  hasSavedScene = false;

  constructor() {
    super({ key: "PhysicsSandboxScene" });
  }

  create() {
    this.physics.world.setBounds(0, 0, SANDBOX_WIDTH, SANDBOX_HEIGHT);
    this.physics.world.gravity.y = 900;
    this.entities = this.physics.add.group();
    this.platforms = this.physics.add.staticGroup();
    this.drawWorld();
    this.createTextures();
    this.createWorldGeometry();

    this.physics.add.collider(this.entities, this.platforms, (first, second) => {
      this.handleImpact(
        first as Phaser.Physics.Arcade.Image,
        second as Phaser.Physics.Arcade.Image,
      );
    });
    this.physics.add.collider(this.entities, this.entities, (first, second) => {
      this.handleImpact(
        first as Phaser.Physics.Arcade.Image,
        second as Phaser.Physics.Arcade.Image,
      );
    });

    this.cameras.main.setBounds(0, 0, SANDBOX_WIDTH, SANDBOX_HEIGHT);
    this.cameras.main.setZoom(0.82);
    this.cameras.main.centerOn(780, 500);

    this.pointerMarker = this.add.circle(0, 0, 28, 0x86e7ff, 0.12)
      .setStrokeStyle(2, 0x86e7ff, 0.85)
      .setDepth(50)
      .setVisible(false);

    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => this.handlePointerDown(pointer));
    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => this.handlePointerMove(pointer));
    this.input.on("pointerup", (pointer: Phaser.Input.Pointer) => this.handlePointerUp(pointer));
    this.input.on("wheel", (_pointer: Phaser.Input.Pointer, _objects: unknown, _dx: number, dy: number) => {
      const zoom = Phaser.Math.Clamp(this.cameras.main.zoom * (dy > 0 ? 0.9 : 1.1), 0.45, 1.5);
      this.cameras.main.setZoom(zoom);
    });
    this.input.keyboard?.on("keydown", (event: KeyboardEvent) => this.handleKeyDown(event));

    this.input.on("gameout", () => {
      this.dragging = undefined;
      this.cameraPan = undefined;
    });

    this.addBot(550, 740, false);
    this.waterLabel = this.add.text(1510, 827, "SHALLOW TEST POOL", {
      fontFamily: "Arial",
      fontSize: "16px",
      color: "#b9f4ff",
      fontStyle: "bold",
      align: "center",
    }).setOrigin(0.5).setDepth(2);
    this.updateStatus("Workshop Basin ready. Search or pick an item to spawn.");
  }

  drawWorld() {
    const graphics = this.add.graphics().setDepth(-20);
    graphics.fillGradientStyle(0x17243c, 0x17243c, 0x293d54, 0x293d54, 1);
    graphics.fillRect(0, 0, SANDBOX_WIDTH, SANDBOX_HEIGHT);
    graphics.lineStyle(1, 0xa2c8e8, 0.08);
    for (let x = 0; x <= SANDBOX_WIDTH; x += 50) {
      graphics.lineBetween(x, 0, x, SANDBOX_HEIGHT);
    }
    for (let y = 0; y <= SANDBOX_HEIGHT; y += 50) {
      graphics.lineBetween(0, y, SANDBOX_WIDTH, y);
    }

    graphics.fillStyle(0x244861, 0.82);
    graphics.fillRoundedRect(1280, 810, 410, 128, 12);
    graphics.fillStyle(0x6fd8e9, 0.22);
    graphics.fillRect(1290, 817, 390, 9);
    graphics.lineStyle(3, 0x68d8f0, 0.3);
    for (let index = 0; index < 6; index += 1) {
      const x = 1310 + index * 64;
      graphics.lineBetween(x, 850, x + 24, 850);
    }

    this.waterZone = new Phaser.Geom.Rectangle(1280, 805, 410, 130);
    this.add.text(80, 60, "WORKSHOP BASIN  /  TEST ZONE", {
      fontFamily: "Arial",
      fontSize: "18px",
      color: "#c5e1ff",
      fontStyle: "bold",
    }).setDepth(2);
    this.add.text(82, 84, "GRAVITY ON  •  OBJECTS INTERACT WITH THE WORLD", {
      fontFamily: "Arial",
      fontSize: "11px",
      color: "#8ea5c6",
      letterSpacing: 1,
    }).setDepth(2);
  }

  createTextures() {
    for (const material of sandboxMaterials) {
      const canvas = document.createElement("canvas");
      canvas.width = 100;
      canvas.height = 100;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not create sandbox object canvas.");
      this.drawMaterial(context, material);
      this.textures.addCanvas(`sandbox-${material.id}`, canvas);
    }

    const botCanvas = document.createElement("canvas");
    botCanvas.width = 72;
    botCanvas.height = 92;
    const botContext = botCanvas.getContext("2d");
    if (!botContext) throw new Error("Could not create sandbox bot canvas.");
    botContext.fillStyle = "#182234";
    botContext.fillRect(8, 31, 11, 42);
    botContext.fillRect(53, 31, 11, 42);
    botContext.fillStyle = "#68d6cb";
    botContext.fillRect(18, 30, 36, 52);
    botContext.fillStyle = "#b1fff0";
    botContext.fillRect(16, 5, 40, 30);
    botContext.fillStyle = "#192b38";
    botContext.fillRect(23, 15, 8, 7);
    botContext.fillRect(41, 15, 8, 7);
    botContext.fillStyle = "#d5a5ff";
    botContext.fillRect(30, 44, 13, 19);
    botContext.fillStyle = "#17263a";
    botContext.fillRect(10, 78, 20, 10);
    botContext.fillRect(42, 78, 20, 10);
    this.textures.addCanvas("sandbox-helper-bot", botCanvas);

    const platformCanvas = document.createElement("canvas");
    platformCanvas.width = 100;
    platformCanvas.height = 30;
    const platformContext = platformCanvas.getContext("2d");
    if (!platformContext) throw new Error("Could not create sandbox platform canvas.");
    platformContext.fillStyle = "#647b8d";
    platformContext.fillRect(0, 0, 100, 30);
    platformContext.fillStyle = "#9ce8e7";
    platformContext.fillRect(0, 0, 100, 6);
    platformContext.fillStyle = "#405669";
    platformContext.fillRect(0, 23, 100, 7);
    this.textures.addCanvas("sandbox-platform", platformCanvas);
  }

  drawMaterial(context: CanvasRenderingContext2D, material: SandboxMaterial) {
    const color = `#${material.color.toString(16).padStart(6, "0")}`;
    const accent = `#${material.accent.toString(16).padStart(6, "0")}`;
    context.lineWidth = 5;
    context.strokeStyle = "#1a2738";
    context.fillStyle = color;

    if (material.shape === "circle") {
      context.beginPath();
      context.arc(50, 50, 37, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.beginPath();
      context.arc(50, 50, 13, 0, Math.PI * 2);
      context.fillStyle = accent;
      context.fill();
      context.stroke();
    } else if (material.shape === "ramp") {
      context.beginPath();
      context.moveTo(12, 83);
      context.lineTo(83, 18);
      context.lineTo(83, 83);
      context.closePath();
      context.fill();
      context.stroke();
      context.strokeStyle = accent;
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(23, 78);
      context.lineTo(78, 28);
      context.stroke();
    } else if (material.shape === "spring") {
      context.fillRect(18, 23, 64, 59);
      context.strokeRect(18, 23, 64, 59);
      context.strokeStyle = accent;
      context.lineWidth = 7;
      context.beginPath();
      context.moveTo(50, 23);
      context.lineTo(32, 38);
      context.lineTo(68, 51);
      context.lineTo(32, 64);
      context.lineTo(50, 82);
      context.stroke();
    } else {
      const x = material.shape === "panel" ? 29 : 15;
      const y = material.shape === "panel" ? 8 : 17;
      const width = material.shape === "panel" ? 42 : 70;
      const height = material.shape === "panel" ? 84 : 66;
      context.fillRect(x, y, width, height);
      context.strokeRect(x, y, width, height);
      context.fillStyle = accent;
      if (material.shape === "barrel") {
        context.fillRect(19, 29, 62, 8);
        context.fillRect(19, 63, 62, 8);
        context.beginPath();
        context.ellipse(50, 18, 35, 10, 0, 0, Math.PI * 2);
        context.fill();
      } else if (material.id === "battery") {
        context.fillRect(34, 8, 32, 10);
        context.fillRect(33, 39, 34, 9);
        context.fillRect(43, 29, 14, 30);
      } else if (material.id === "fan") {
        context.beginPath();
        context.arc(50, 50, 25, 0, Math.PI * 2);
        context.strokeStyle = accent;
        context.lineWidth = 5;
        context.stroke();
        context.beginPath();
        context.arc(50, 50, 7, 0, Math.PI * 2);
        context.fill();
        for (let blade = 0; blade < 4; blade += 1) {
          context.save();
          context.translate(50, 50);
          context.rotate((Math.PI / 2) * blade);
          context.fillRect(-5, -24, 10, 17);
          context.restore();
        }
      } else {
        context.fillRect(23, 26, 54, 8);
        context.fillRect(23, 65, 54, 8);
        context.beginPath();
        context.arc(50, 50, 6, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  createWorldGeometry() {
    this.platforms.create(900, 960, "sandbox-platform")
      .setDisplaySize(SANDBOX_WIDTH, 80)
      .refreshBody();
    this.platforms.create(20, 500, "sandbox-platform")
      .setDisplaySize(40, SANDBOX_HEIGHT)
      .refreshBody();
    this.platforms.create(1780, 500, "sandbox-platform")
      .setDisplaySize(40, SANDBOX_HEIGHT)
      .refreshBody();
    this.platforms.create(430, 770, "sandbox-platform")
      .setDisplaySize(300, 30)
      .refreshBody();
    this.platforms.create(930, 670, "sandbox-platform")
      .setDisplaySize(270, 30)
      .refreshBody();
    this.platforms.create(1320, 610, "sandbox-platform")
      .setDisplaySize(260, 30)
      .refreshBody();
  }

  addBot(x: number, y: number, recordHistory = true) {
    if (recordHistory) this.recordUndo();
    const bot = this.physics.add.image(x, y, "sandbox-helper-bot").setDepth(10);
    bot.setDisplaySize(64, 82);
    bot.setSize(44, 70);
    bot.setCollideWorldBounds(true);
    bot.setBounce(0.02);
    bot.setDragX(180);
    bot.setMass(1.6);
    bot.setData({
      kind: "helper-bot",
      label: "Helper bot",
      material: "metal",
      health: 100,
      maxHealth: 100,
      frozen: false,
      nextImpact: 0,
      bot: true,
    });
    this.entities.add(bot);
    return bot;
  }

  spawnObject(materialId: string, x?: number, y?: number, recordHistory = true) {
    const material = sandboxMaterials.find((entry) => entry.id === materialId);
    if (!material) return;
    if (this.entities.getLength() >= 80) {
      this.updateStatus("Object limit reached (80). Delete or clear objects to spawn more.");
      return;
    }
    if (recordHistory) this.recordUndo();
    const spawnX = x ?? this.cameras.main.scrollX + 500;
    const spawnY = y ?? this.cameras.main.scrollY + 120;
    const entity = this.physics.add.image(spawnX, spawnY, `sandbox-${material.id}`).setDepth(10);
    const dimensions = this.dimensionsFor(material);
    entity.setDisplaySize(dimensions.width, dimensions.height);
    if (material.shape === "circle") {
      entity.setCircle(Math.min(dimensions.width, dimensions.height) * 0.46);
    } else {
      entity.setSize(dimensions.width * 0.9, dimensions.height * 0.9);
    }
    entity.setCollideWorldBounds(true);
    entity.setBounce(material.bounce);
    entity.setDragX(material.drag);
    entity.setMass(material.mass);
    entity.setData({
      kind: material.id,
      label: material.label,
      material: material.id,
      health: material.health,
      maxHealth: material.health,
      frozen: false,
      nextImpact: 0,
      bot: false,
    });
    if (material.shape === "ramp") entity.setAngle(-20);
    this.entities.add(entity);
    this.selectEntity(entity);
  }

  dimensionsFor(material: SandboxMaterial) {
    const sizes: Record<string, { width: number; height: number }> = {
      wood: { width: 76, height: 66 },
      metal: { width: 72, height: 72 },
      glass: { width: 40, height: 108 },
      rubber: { width: 70, height: 70 },
      barrel: { width: 68, height: 80 },
      ramp: { width: 112, height: 76 },
      battery: { width: 58, height: 82 },
      fan: { width: 74, height: 74 },
      wheel: { width: 76, height: 76 },
      spring: { width: 64, height: 78 },
    };
    return sizes[material.id] ?? { width: 72, height: 72 };
  }

  getEntityAt(x: number, y: number) {
    const children = [...this.entities.getChildren()] as Phaser.Physics.Arcade.Image[];
    return children.reverse().find((entity) =>
      entity.active && entity.getBounds().contains(x, y),
    );
  }

  handlePointerDown(pointer: Phaser.Input.Pointer) {
    if (pointer.button === 2 || pointer.middleButtonDown()) {
      this.cameraPan = {
        x: pointer.x,
        y: pointer.y,
        scrollX: this.cameras.main.scrollX,
        scrollY: this.cameras.main.scrollY,
      };
      return;
    }
    if (pointer.button !== 0) return;
    const x = pointer.worldX;
    const y = pointer.worldY;
    const entity = this.getEntityAt(x, y);

    if (this.tool === "grab") {
      if (entity) {
        this.recordUndo();
        this.dragging = entity;
        this.selectEntity(entity);
        this.dragStart = this.captureState();
        entity.setVelocity(0, 0);
      } else {
        this.selected = undefined;
          this.onSelection?.("");
          this.updateStatus("Click an item to spawn it, or drag an object to move it.");
      }
    } else if (this.tool === "freeze" && entity) {
      this.setFrozen(entity, !entity.getData("frozen"));
    } else if (this.tool === "eraser" && entity) {
      this.recordUndo();
      const label = entity.getData("label") as string;
      this.entities.remove(entity, true, true);
      if (this.selected === entity) {
        this.selected = undefined;
        this.onSelection?.("");
      }
      this.updateStatus(`${label} removed.`);
    } else if (this.tool === "repair" && entity) {
      const health = entity.getData("health") as number;
      const maxHealth = entity.getData("maxHealth") as number;
      entity.setData("health", Math.min(maxHealth, health + 30));
      this.updateStatus(`${entity.getData("label")} repaired.`);
    } else if (this.tool === "blast") {
      this.applyPulse(x, y);
    }

    this.pointerMarker.setPosition(x, y).setVisible(true);
    this.time.delayedCall(280, () => this.pointerMarker.setVisible(false));
  }

  handlePointerMove(pointer: Phaser.Input.Pointer) {
    this.pointerMarker.setPosition(pointer.worldX, pointer.worldY);
    if (this.cameraPan) {
      const camera = this.cameras.main;
      camera.setScroll(
        this.cameraPan.scrollX - (pointer.x - this.cameraPan.x) / camera.zoom,
        this.cameraPan.scrollY - (pointer.y - this.cameraPan.y) / camera.zoom,
      );
    }
    if (this.dragging) {
      this.dragging.setPosition(pointer.worldX, pointer.worldY);
      this.dragging.setVelocity(0, 0);
    }
  }

  handlePointerUp(_pointer: Phaser.Input.Pointer) {
    if (this.dragging) this.dragging.setVelocity(0, 0);
    this.dragging = undefined;
    this.cameraPan = undefined;
    this.dragStart = undefined;
  }

  handleKeyDown(event: KeyboardEvent) {
    if (event.code === "Space") {
      event.preventDefault();
      this.setPaused(this.mode === "running");
    } else if (event.code === "Delete" && this.selected) {
      this.recordUndo();
      this.entities.remove(this.selected, true, true);
      this.selected = undefined;
    } else if (event.code === "KeyR" && this.selected) {
      this.selected.setAngle(this.selected.angle + 15);
    } else if ((event.ctrlKey || event.metaKey) && event.code === "KeyZ") {
      event.preventDefault();
      this.undo();
    } else if ((event.ctrlKey || event.metaKey) && event.code === "KeyY") {
      event.preventDefault();
      this.redo();
    }
  }

  setTool(tool: SandboxToolId) {
    this.tool = tool;
    this.dragging = undefined;
    const description = sandboxTools.find((entry) => entry.id === tool)?.hint ?? "";
    this.updateStatus(description);
  }

  selectEntity(entity: Phaser.Physics.Arcade.Image) {
    this.selected = entity;
    this.onSelection?.(entity.getData("label") as string);
    this.updateStatus(
      `${entity.getData("label")} • ${Math.ceil(entity.getData("health") as number)} HP • ${entity.getData("material")}`,
    );
  }

  setFrozen(entity: Phaser.Physics.Arcade.Image, frozen: boolean) {
    const body = entity.body as Phaser.Physics.Arcade.Body;
    entity.setData("frozen", frozen);
    body.setAllowGravity(!frozen);
    body.setImmovable(frozen);
    if (frozen) entity.setVelocity(0, 0);
    this.updateStatus(`${entity.getData("label")} ${frozen ? "frozen" : "unfrozen"}.`);
  }

  applyPulse(x: number, y: number) {
    this.recordUndo();
    const radius = 260;
    const pulse = this.add.circle(x, y, 16, 0xa5f3ff, 0.45).setDepth(45);
    this.tweens.add({
      targets: pulse,
      radius,
      alpha: 0,
      duration: 420,
      onComplete: () => pulse.destroy(),
    });
    for (const entity of this.entities.getChildren() as Phaser.Physics.Arcade.Image[]) {
      const distance = Phaser.Math.Distance.Between(x, y, entity.x, entity.y);
      if (distance > radius) continue;
      const direction = new Phaser.Math.Vector2(entity.x - x, entity.y - y).normalize();
      const force = (1 - distance / radius) * 720;
      entity.setVelocity(
        entity.body instanceof Phaser.Physics.Arcade.Body
          ? entity.body.velocity.x + direction.x * force
          : direction.x * force,
        entity.body instanceof Phaser.Physics.Arcade.Body
          ? entity.body.velocity.y + direction.y * force - 120
          : direction.y * force - 120,
      );
      if (!entity.getData("frozen")) {
        const material = entity.getData("material") as string;
        const resistance = material === "metal" ? 0.55 : material === "glass" ? 1.5 : 1;
        this.damageEntity(entity, 14 * (1 - distance / radius) / resistance);
      }
    }
    this.cameras.main.shake(100, 0.0025);
    this.updateStatus("Pulse wave launched nearby objects and dealt impact damage.");
  }

  damageEntity(entity: Phaser.Physics.Arcade.Image, amount: number) {
    const health = entity.getData("health") as number;
    const nextHealth = Math.max(0, health - amount);
    entity.setData("health", nextHealth);
    if (nextHealth === 0 && !entity.getData("bot")) {
      this.entities.remove(entity, true, true);
      if (this.selected === entity) {
        this.selected = undefined;
        this.onSelection?.("");
      }
      this.updateStatus(`${entity.getData("label")} broke apart.`);
    }
  }

  handleImpact(first: Phaser.Physics.Arcade.Image, second: Phaser.Physics.Arcade.Image) {
    const now = this.time.now;
    const speed = Math.max(
      first.body instanceof Phaser.Physics.Arcade.Body ? first.body.speed : 0,
      second.body instanceof Phaser.Physics.Arcade.Body ? second.body.speed : 0,
    );
    if (speed < 290) return;
    for (const entity of [first, second]) {
      if (!entity.active || (entity.getData("nextImpact") as number) > now) continue;
      entity.setData("nextImpact", now + 700);
      const material = entity.getData("material") as string;
      const resistance = material === "metal" ? 0.25 : material === "glass" ? 1.4 : 0.75;
      this.damageEntity(entity, Math.min(20, (speed - 260) / 42) * resistance);
    }
  }

  updateBot(time: number) {
    const bot = (this.entities.getChildren() as Phaser.Physics.Arcade.Image[])
      .find((entity) => entity.active && entity.getData("bot"));
    if (!bot || bot.getData("frozen")) return;
    const body = bot.body as Phaser.Physics.Arcade.Body;
    if (time >= this.botThinkAt) {
      this.botThinkAt = time + Phaser.Math.Between(900, 1800);
      if (Math.random() < 0.18) this.botDirection *= -1;
      if (Math.random() < 0.2 && body.blocked.down) body.setVelocityY(-350);
    }
    body.setVelocityX(this.botDirection * 62);
    bot.setFlipX(this.botDirection < 0);
    if (bot.x < 130 || bot.x > 1650) this.botDirection *= -1;
  }

  updateWater() {
    for (const entity of this.entities.getChildren() as Phaser.Physics.Arcade.Image[]) {
      const body = entity.body as Phaser.Physics.Arcade.Body;
      if (entity.getData("frozen")) continue;
      const inWater = Phaser.Geom.Rectangle.Contains(this.waterZone, entity.x, entity.y);
      if (inWater !== entity.getData("inWater")) {
        entity.setData("inWater", inWater);
        body.setAllowGravity(!inWater);
        if (inWater) {
          entity.setTint(0xb8efff);
          this.updateStatus(`${entity.getData("label")} entered the pool and began to float.`);
        } else {
          entity.clearTint();
          this.updateStatus(`${entity.getData("label")} left the pool.`);
        }
      }
      if (inWater) {
        body.setVelocityY((body.velocity.y + (entity.y < 855 ? 50 : -45)) * 0.94);
        body.setVelocityX(body.velocity.x * 0.98);
      }
    }
  }

  captureState(): SandboxSavedEntity[] {
    return (this.entities.getChildren() as Phaser.Physics.Arcade.Image[])
      .filter((entity) => entity.active)
      .map((entity) => ({
        kind: entity.getData("kind") as string,
        x: entity.x,
        y: entity.y,
        angle: entity.angle,
        scaleX: entity.scaleX,
        scaleY: entity.scaleY,
        frozen: Boolean(entity.getData("frozen")),
        health: entity.getData("health") as number,
      }));
  }

  restoreState(state: SandboxSavedEntity[]) {
    for (const entity of [...this.entities.getChildren()]) this.entities.remove(entity, true, true);
    for (const record of state) {
      if (record.kind === "helper-bot") {
        const bot = this.addBot(record.x, record.y, false);
        bot.setAngle(record.angle);
        bot.setScale(record.scaleX, record.scaleY);
        bot.setData("health", record.health);
        if (record.frozen) this.setFrozen(bot, true);
        continue;
      }
      const material = sandboxMaterials.find((item) => item.id === record.kind);
      if (!material) continue;
      this.spawnObject(record.kind, record.x, record.y, false);
      const entity = this.selected;
      if (!entity) continue;
      entity.setAngle(record.angle);
      entity.setScale(record.scaleX, record.scaleY);
      entity.setData("health", record.health);
      if (record.frozen) this.setFrozen(entity, true);
    }
    this.selected = undefined;
    this.onSelection?.("");
  }

  recordUndo() {
    this.undoStack.push(this.captureState());
    if (this.undoStack.length > 40) this.undoStack.shift();
    this.redoStack = [];
  }

  undo() {
    const previous = this.undoStack.pop();
    if (!previous) {
      this.updateStatus("Nothing to undo.");
      return;
    }
    this.redoStack.push(this.captureState());
    this.restoreState(previous);
    this.updateStatus("Undid the last sandbox change.");
  }

  redo() {
    const next = this.redoStack.pop();
    if (!next) {
      this.updateStatus("Nothing to redo.");
      return;
    }
    this.undoStack.push(this.captureState());
    this.restoreState(next);
    this.updateStatus("Redid the sandbox change.");
  }

  saveScene() {
    try {
      localStorage.setItem(SCENE_STORAGE_KEY, JSON.stringify({
        version: 1,
        entities: this.captureState(),
      }));
      this.hasSavedScene = true;
      this.updateStatus("Scene saved in this browser.");
      return true;
    } catch (error) {
      console.error("Could not save the physics sandbox scene.", error);
      this.updateStatus("Save failed. Browser storage may be unavailable.");
      return false;
    }
  }

  loadScene() {
    try {
      const saved = localStorage.getItem(SCENE_STORAGE_KEY);
      if (!saved) {
        this.updateStatus("No saved scene found yet. Use Save first.");
        return false;
      }
      const parsed: unknown = JSON.parse(saved);
      if (
        typeof parsed !== "object" ||
        parsed === null ||
        !("version" in parsed) ||
        parsed.version !== 1 ||
        !("entities" in parsed) ||
        !Array.isArray(parsed.entities)
      ) {
        throw new Error("Saved scene data is not a supported version.");
      }
      this.recordUndo();
      this.restoreState(parsed.entities as SandboxSavedEntity[]);
      this.updateStatus("Saved scene loaded.");
      return true;
    } catch (error) {
      console.error("Could not load the physics sandbox scene.", error);
      this.updateStatus("Load failed: saved scene data is invalid.");
      return false;
    }
  }

  resetScene() {
    this.recordUndo();
    this.restoreState([]);
    this.addBot(550, 740, false);
    this.updateStatus("Scene reset. A helper bot is ready.");
  }

  clearScene() {
    this.recordUndo();
    this.restoreState([]);
    this.updateStatus("All spawned objects cleared.");
  }

  duplicateSelected() {
    if (!this.selected) return;
    const kind = this.selected.getData("kind") as string;
    if (kind === "helper-bot") {
      const bot = this.addBot(this.selected.x + 55, this.selected.y - 20);
      this.selectEntity(bot);
    } else {
      this.spawnObject(kind, this.selected.x + 55, this.selected.y - 20);
    }
  }

  rotateSelected() {
    if (!this.selected) return;
    this.recordUndo();
    this.selected.setAngle(this.selected.angle + 15);
  }

  resizeSelected() {
    if (!this.selected) return;
    this.recordUndo();
    this.selected.setScale(
      Phaser.Math.Clamp(this.selected.scaleX + 0.12, 0.55, 2.2),
      Phaser.Math.Clamp(this.selected.scaleY + 0.12, 0.55, 2.2),
    );
    this.updateStatus(`${this.selected.getData("label")} resized.`);
  }

  setPaused(paused: boolean) {
    this.mode = paused ? "paused" : "running";
    this.physics.world.isPaused = paused;
    this.updateStatus(paused ? "Simulation paused." : "Simulation running.");
  }

  setSpeed(speed: number) {
    this.speed = speed;
    this.physics.world.timeScale = speed;
    this.updateStatus(`Simulation speed set to ${speed}×.`);
  }

  updateStatus(message: string) {
    this.statusMessage = message;
    this.onStatus?.(message);
  }

  update() {
    this.updateWater();
    this.updateBot(this.time.now);
  }
}

function getScene(game: Phaser.Game | null) {
  return game?.scene.getScene("PhysicsSandboxScene") as PhysicsSandboxScene | undefined;
}

const PhysicsSandbox: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const gameRef = useRef<Phaser.Game | null>(null);
  const [query, setQuery] = useState("");
  const [selectedTool, setSelectedTool] = useState<SandboxToolId>("grab");
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [status, setStatus] = useState("Loading Workshop Basin…");
  const [selectedName, setSelectedName] = useState("");

  useEffect(() => {
    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      width: 1000,
      height: 620,
      parent: "physics-sandbox-canvas",
      backgroundColor: "#17243c",
      physics: {
        default: "arcade",
        arcade: { gravity: { x: 0, y: 900 }, debug: false },
      },
      scene: PhysicsSandboxScene,
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
    };

    const game = new Phaser.Game(config);
    gameRef.current = game;
    game.events.once("ready", () => {
      const scene = getScene(game);
      if (scene) {
        scene.onStatus = setStatus;
        scene.onSelection = setSelectedName;
        setStatus(scene.statusMessage);
      }
    });

    return () => {
      game.destroy(true);
      gameRef.current = null;
    };
  }, []);

  const runSceneAction = (action: (scene: PhysicsSandboxScene) => void) => {
    const scene = getScene(gameRef.current);
    if (!scene) {
      setStatus("The sandbox is still loading. Try again in a moment.");
      return;
    }
    action(scene);
  };

  const chooseTool = (tool: SandboxToolId) => {
    setSelectedTool(tool);
    runSceneAction((scene) => scene.setTool(tool));
  };

  const togglePause = () => {
    const next = !paused;
    setPaused(next);
    runSceneAction((scene) => scene.setPaused(next));
  };

  const changeSpeed = (next: number) => {
    setSpeed(next);
    runSceneAction((scene) => scene.setSpeed(next));
  };

  const filteredMaterials = sandboxMaterials.filter((material) =>
    `${material.label} ${material.id}`.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="physics-sandbox">
      <header className="physics-sandbox-header">
        <div>
          <p className="physics-sandbox-kicker">FREE BUILD • PHYSICS PLAYGROUND</p>
          <h2>Workshop Basin</h2>
        </div>
        <div className="physics-sandbox-status" role="status" aria-live="polite">
          <span className="physics-status-dot" />
          {status}
        </div>
        <button type="button" className="physics-sandbox-button" onClick={onBack}>Back to games</button>
      </header>

      <div className="physics-sandbox-toolbar" role="toolbar" aria-label="Sandbox controls">
        <button type="button" className="physics-sandbox-button" onClick={togglePause}>{paused ? "▶ Play" : "Ⅱ Pause"}</button>
        <button type="button" className={`physics-sandbox-button ${speed === 0.5 ? "is-active" : ""}`} onClick={() => changeSpeed(0.5)}>½ Slow</button>
        <button type="button" className={`physics-sandbox-button ${speed === 1 ? "is-active" : ""}`} onClick={() => changeSpeed(1)}>1× Normal</button>
        <button type="button" className={`physics-sandbox-button ${speed === 1.7 ? "is-active" : ""}`} onClick={() => changeSpeed(1.7)}>» Fast</button>
        <span className="physics-toolbar-divider" />
        <button type="button" className="physics-sandbox-button" onClick={() => runSceneAction((scene) => scene.undo())}>↶ Undo</button>
        <button type="button" className="physics-sandbox-button" onClick={() => runSceneAction((scene) => scene.redo())}>↷ Redo</button>
        <button type="button" className="physics-sandbox-button" onClick={() => runSceneAction((scene) => scene.saveScene())}>Save</button>
        <button type="button" className="physics-sandbox-button" onClick={() => runSceneAction((scene) => scene.loadScene())}>Load</button>
        <button type="button" className="physics-sandbox-button" onClick={() => runSceneAction((scene) => scene.resetScene())}>Reset</button>
        <button type="button" className="physics-sandbox-button physics-danger-button" onClick={() => runSceneAction((scene) => scene.clearScene())}>Clear all</button>
      </div>

      <div className="physics-sandbox-main">
        <aside className="physics-spawn-panel" aria-label="Spawn menu">
          <div className="physics-spawn-panel-title">
            <h3>Spawn menu</h3>
            <span>10 items + 1 bot</span>
          </div>
          <label className="physics-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Search objects…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search spawn items"
            />
          </label>
          <div className="physics-spawn-list">
            {filteredMaterials.map((material) => (
              <button
                type="button"
                key={material.id}
                className="physics-spawn-item"
                onClick={() => runSceneAction((scene) => scene.spawnObject(material.id))}
              >
                <span className={`physics-object-token physics-token-${material.id}`} />
                <span><strong>{material.label}</strong><small>{material.label} material</small></span>
                <span className="physics-add-symbol">+</span>
              </button>
            ))}
            {filteredMaterials.length === 0 && <p className="physics-empty-search">No matching objects.</p>}
            {!query && (
              <button
                type="button"
                className="physics-spawn-item physics-bot-spawn"
                onClick={() => runSceneAction((scene) => scene.addBot(640, 200))}
              >
                <span className="physics-object-token physics-token-bot" />
                <span><strong>Helper Bot</strong><small>Patrols and reacts to physics</small></span>
                <span className="physics-add-symbol">+</span>
              </button>
            )}
          </div>
          <div className="physics-material-legend">
            <strong>Material behavior</strong>
            <span>Mass · bounce · friction · strength are tuned per object.</span>
          </div>
        </aside>

        <section className="physics-stage-column">
          <nav className="physics-tool-tabs" aria-label="Sandbox tools">
            {sandboxTools.map((tool) => (
              <button
                type="button"
                key={tool.id}
                title={tool.hint}
                aria-pressed={selectedTool === tool.id}
                className={`physics-tool-button ${selectedTool === tool.id ? "is-active" : ""}`}
                onClick={() => chooseTool(tool.id)}
              >
                <span className="physics-tool-icon">{tool.icon}</span>
                {tool.label}
              </button>
            ))}
          </nav>
          <div className="physics-stage-wrap">
            <div className="physics-stage" id="physics-sandbox-canvas" />
            <div className="physics-stage-help">Right-click drag to pan • Scroll to zoom • Grab tool drags objects • R rotates selected object</div>
          </div>
          <div className="physics-selection-controls">
            <span>{selectedName ? `Selected: ${selectedName}` : "No object selected"}</span>
            <button type="button" className="physics-sandbox-button" onClick={() => runSceneAction((scene) => scene.rotateSelected())}>Rotate ↻</button>
            <button type="button" className="physics-sandbox-button" onClick={() => runSceneAction((scene) => scene.resizeSelected())}>Resize +</button>
            <button type="button" className="physics-sandbox-button" onClick={() => runSceneAction((scene) => scene.duplicateSelected())}>Duplicate</button>
            <button type="button" className="physics-sandbox-button" onClick={() => runSceneAction((scene) => scene.selected && scene.setFrozen(scene.selected, !scene.selected.getData("frozen")))}>Freeze / unfreeze</button>
            <button type="button" className="physics-sandbox-button" onClick={() => runSceneAction((scene) => scene.selected && scene.damageEntity(scene.selected, 20))}>Damage selected</button>
          </div>
        </section>
      </div>
      <p className="physics-sandbox-footnote">
        Original generated placeholder graphics. Stage 1 includes one map, a helper bot, ten physics objects, five tools, save/load, undo/redo, and time controls.
      </p>
    </div>
  );
};

export default PhysicsSandbox;
