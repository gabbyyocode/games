import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import "./HorrorGame.css";

interface GameState {
  isPaused: boolean;
  health: number;
  sanity: number;
  hasLantern: boolean;
  currentRoom: string;
}

interface Room {
  name: string;
  position: THREE.Vector3;
  size: { width: number; height: number; depth: number };
  doors: Door[];
  objects: RoomObject[];
  lights: RoomLight[];
}

interface Door {
  position: THREE.Vector3;
  rotation: number;
  targetRoom: string;
  targetPosition: THREE.Vector3;
  width: number;
  height: number;
  isLocked: boolean;
}

interface RoomObject {
  type: string;
  position: THREE.Vector3;
  rotation: THREE.Euler;
  scale: THREE.Vector3;
  color: number;
}

interface RoomLight {
  type: "point" | "directional" | "spot";
  position: THREE.Vector3;
  color: number;
  intensity: number;
  range?: number;
}

const HorrorGameMultiRoom: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const playerRef = useRef({ x: 0, y: 1.6, z: 0, pitch: 0, yaw: 0 });
  const keysRef = useRef<Record<string, boolean>>({});
  const fogRef = useRef<{ geometry: THREE.BufferGeometry; particles: THREE.Points } | null>(null);
  const lightsRef = useRef<{ main: THREE.PointLight; emergency: THREE.PointLight } | null>(null);
  const collisionBoxesRef = useRef<{ min: THREE.Vector3; max: THREE.Vector3 }[]>([]);
  const roomMeshesRef = useRef<Map<string, THREE.Group>>(new Map());

  const [gameState, setGameState] = useState<GameState>({
    isPaused: false,
    health: 100,
    sanity: 100,
    hasLantern: true,
    currentRoom: "entrance",
  });

  // Define room layouts
  const rooms: { [key: string]: Room } = {
    entrance: {
      name: "Entrance Hall",
      position: new THREE.Vector3(0, 0, 0),
      size: { width: 10, height: 3.5, depth: 15 },
      doors: [
        {
          position: new THREE.Vector3(0, 1.5, 7.5),
          rotation: 0,
          targetRoom: "hallway",
          targetPosition: new THREE.Vector3(0, 1.6, -6),
          width: 2,
          height: 3,
          isLocked: false,
        },
      ],
      objects: [
        { type: "desk", position: new THREE.Vector3(-3, 0.75, -5), rotation: new THREE.Euler(0, 0, 0), scale: new THREE.Vector3(2, 1.5, 1), color: 0x5a4a38 },
        { type: "chair", position: new THREE.Vector3(-3, 0.25, -3.5), rotation: new THREE.Euler(0, Math.PI / 4, 0.3), scale: new THREE.Vector3(1, 0.5, 1), color: 0x4a3728 },
      ],
      lights: [
        { type: "point", position: new THREE.Vector3(0, 2.8, 0), color: 0xff9944, intensity: 2.0, range: 15 },
      ],
    },
    hallway: {
      name: "Long Hallway",
      position: new THREE.Vector3(0, 0, 10),
      size: { width: 4, height: 3, depth: 20 },
      doors: [
        {
          position: new THREE.Vector3(0, 1.5, -9.5),
          rotation: Math.PI,
          targetRoom: "entrance",
          targetPosition: new THREE.Vector3(0, 1.6, 7),
          width: 2,
          height: 3,
          isLocked: false,
        },
        {
          position: new THREE.Vector3(0, 1.5, 9.5),
          rotation: 0,
          targetRoom: "living",
          targetPosition: new THREE.Vector3(0, 1.6, -4),
          width: 2,
          height: 3,
          isLocked: false,
        },
      ],
      objects: [
        { type: "shelf", position: new THREE.Vector3(1.8, 1, 0), rotation: new THREE.Euler(0, 0, 0), scale: new THREE.Vector3(0.5, 2, 0.5), color: 0x5a4a38 },
      ],
      lights: [
        { type: "point", position: new THREE.Vector3(0, 2.5, 0), color: 0xffaa44, intensity: 1.5, range: 12 },
        { type: "point", position: new THREE.Vector3(0, 2.5, 10), color: 0xff5544, intensity: 0.8, range: 10 },
      ],
    },
    living: {
      name: "Living Room",
      position: new THREE.Vector3(0, 0, 30),
      size: { width: 12, height: 3.5, depth: 10 },
      doors: [
        {
          position: new THREE.Vector3(0, 1.5, -4.5),
          rotation: Math.PI,
          targetRoom: "hallway",
          targetPosition: new THREE.Vector3(0, 1.6, 9),
          width: 2,
          height: 3,
          isLocked: false,
        },
      ],
      objects: [
        { type: "sofa", position: new THREE.Vector3(0, 0.6, 2), rotation: new THREE.Euler(0, 0, 0), scale: new THREE.Vector3(3, 1.2, 1.5), color: 0x6a5a4a },
        { type: "table", position: new THREE.Vector3(0, 0.75, 0), rotation: new THREE.Euler(0, 0, 0), scale: new THREE.Vector3(2, 0.1, 1.5), color: 0x5a4a38 },
        { type: "painting", position: new THREE.Vector3(-5.8, 2, 1), rotation: new THREE.Euler(0, 0, 0), scale: new THREE.Vector3(0.5, 1, 0.1), color: 0x3a4a5a },
        { type: "lamp", position: new THREE.Vector3(5, 2, 2), rotation: new THREE.Euler(0, 0, 0), scale: new THREE.Vector3(0.3, 1.5, 0.3), color: 0xffaa44 },
      ],
      lights: [
        { type: "point", position: new THREE.Vector3(-2, 2.8, 0), color: 0xff9944, intensity: 1.8, range: 12 },
        { type: "point", position: new THREE.Vector3(2, 2.8, 0), color: 0xffaa44, intensity: 1.6, range: 12 },
      ],
    },
  };

  useEffect(() => {
    if (!containerRef.current) return;

    // Initialize scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f0f15);
    scene.fog = new THREE.Fog(0x1a2a3a, 20, 100);
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    camera.position.set(playerRef.current.x, playerRef.current.y, playerRef.current.z);
    cameraRef.current = camera;

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Global lighting
    const ambientLight = new THREE.AmbientLight(0x1a2a3a, 0.4);
    scene.add(ambientLight);

    // Lights for reference
    const mainLight = new THREE.PointLight(0xff9944, 2.2, 150);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.width = 2048;
    mainLight.shadow.mapSize.height = 2048;
    scene.add(mainLight);

    const emergencyLight = new THREE.PointLight(0x991111, 0.8, 80);
    scene.add(emergencyLight);

    lightsRef.current = { main: mainLight, emergency: emergencyLight };

    // Build all rooms
    Object.entries(rooms).forEach(([roomKey, room]) => {
      buildRoom(room, roomKey);
    });

    // Add fog particles
    createFogParticles(scene);

    // Input handlers
    const handleKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = true;

      if (e.key === "Escape") {
        setGameState((prev) => ({ ...prev, isPaused: !prev.isPaused }));
      }

      if (e.key === "r" || e.key === "R") {
        playerRef.current = { x: 0, y: 1.6, z: 0, pitch: 0, yaw: 0 };
        setGameState({ isPaused: false, health: 100, sanity: 100, hasLantern: true, currentRoom: "entrance" });
      }

      if (e.key === "l" || e.key === "L") {
        setGameState((prev) => ({ ...prev, hasLantern: !prev.hasLantern }));
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (gameState.isPaused) return;

      const sensitivity = 0.002;
      playerRef.current.yaw -= e.movementX * sensitivity;
      playerRef.current.pitch -= e.movementY * sensitivity;
      playerRef.current.pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, playerRef.current.pitch));
    };

    const handleClick = () => {
      if (renderer.domElement.requestPointerLock) {
        renderer.domElement.requestPointerLock();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("mousemove", handleMouseMove);
    renderer.domElement.addEventListener("click", handleClick);

    // Animation loop
    const animate = () => {
      requestAnimationFrame(animate);

      if (!gameState.isPaused && lightsRef.current) {
        const flicker = Math.random();
        if (flicker < 0.02) {
          lightsRef.current.main.intensity = 0.5 + Math.random() * 1.5;
        } else {
          lightsRef.current.main.intensity += (2.0 - lightsRef.current.main.intensity) * 0.05;
        }

        const pulse = Math.sin(Date.now() * 0.003) * 0.3 + 0.7;
        lightsRef.current.emergency.intensity = pulse;

        if (fogRef.current) {
          fogRef.current.particles.rotation.y += 0.00005;
          const positionAttribute = fogRef.current.geometry.getAttribute("position");
          const positions = positionAttribute.array as Float32Array;
          for (let i = 1; i < positions.length; i += 3) {
            positions[i] = (positions[i] + 0.0005) % 10;
          }
          positionAttribute.needsUpdate = true;
        }

        // Player movement with collision
        const speed = 0.08;
        const direction = new THREE.Vector3();
        const playerRadius = 0.4;

        if (keysRef.current["w"]) direction.z -= 1;
        if (keysRef.current["s"]) direction.z += 1;
        if (keysRef.current["a"]) direction.x -= 1;
        if (keysRef.current["d"]) direction.x += 1;

        if (direction.length() > 0) {
          direction.normalize();
        }

        const cos = Math.cos(playerRef.current.yaw);
        const sin = Math.sin(playerRef.current.yaw);
        const moveX = direction.x * cos - direction.z * sin;
        const moveZ = direction.x * sin + direction.z * cos;

        const newX = playerRef.current.x + moveX * speed;
        const newZ = playerRef.current.z + moveZ * speed;

        // Check room transitions
        checkRoomTransition(newX, newZ);

        let canMove = true;
        for (const box of collisionBoxesRef.current) {
          if (
            newX + playerRadius > box.min.x &&
            newX - playerRadius < box.max.x &&
            playerRef.current.y + playerRadius > box.min.y &&
            playerRef.current.y - playerRadius < box.max.y &&
            newZ + playerRadius > box.min.z &&
            newZ - playerRadius < box.max.z
          ) {
            canMove = false;
            break;
          }
        }

        if (canMove) {
          playerRef.current.x = newX;
          playerRef.current.z = newZ;
        }

        camera.position.set(playerRef.current.x, playerRef.current.y, playerRef.current.z);
        const euler = new THREE.Euler(playerRef.current.pitch, playerRef.current.yaw, 0, "YXZ");
        camera.quaternion.setFromEuler(euler);

        if (lightsRef.current) {
          if (gameState.hasLantern) {
            lightsRef.current.main.intensity = 2.2 + Math.sin(Date.now() * 0.001) * 0.4;
          } else {
            lightsRef.current.main.intensity = 0.3;
          }
        }

        const distanceFromLight = Math.sqrt(
          Math.pow(playerRef.current.x, 2) + Math.pow(playerRef.current.z, 2)
        );
        if (distanceFromLight > 25) {
          setGameState((prev) => ({
            ...prev,
            sanity: Math.max(0, prev.sanity - 0.02),
          }));
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener("click", handleClick);
      renderer.dispose();
      containerRef.current?.removeChild(renderer.domElement);
    };
  }, [gameState.isPaused, gameState.hasLantern, gameState.currentRoom]);

  const buildRoom = (room: Room, roomKey: string) => {
    const group = new THREE.Group();

    // Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(room.size.width, room.size.depth),
      new THREE.MeshStandardMaterial({
        color: 0x2a2a2a,
        roughness: 0.95,
        metalness: 0.1,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    group.add(floor);

    // Ceiling
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(room.size.width, room.size.depth),
      new THREE.MeshStandardMaterial({
        color: 0x1a1a1f,
        roughness: 0.98,
        metalness: 0,
      })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = room.size.height;
    ceiling.receiveShadow = true;
    group.add(ceiling);

    // Walls
    const wallMaterial = new THREE.MeshStandardMaterial({
      color: 0x3a3a3a,
      roughness: 0.92,
      metalness: 0.05,
    });

    // Back wall
    const backWall = new THREE.Mesh(
      new THREE.PlaneGeometry(room.size.width, room.size.height),
      wallMaterial
    );
    backWall.position.z = -room.size.depth / 2;
    backWall.position.y = room.size.height / 2;
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    group.add(backWall);

    // Front wall
    const frontWall = new THREE.Mesh(
      new THREE.PlaneGeometry(room.size.width, room.size.height),
      wallMaterial
    );
    frontWall.position.z = room.size.depth / 2;
    frontWall.position.y = room.size.height / 2;
    frontWall.castShadow = true;
    frontWall.receiveShadow = true;
    group.add(frontWall);

    // Left wall
    const leftWall = new THREE.Mesh(
      new THREE.PlaneGeometry(room.size.depth, room.size.height),
      wallMaterial
    );
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.x = -room.size.width / 2;
    leftWall.position.y = room.size.height / 2;
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    group.add(leftWall);

    // Right wall
    const rightWall = new THREE.Mesh(
      new THREE.PlaneGeometry(room.size.depth, room.size.height),
      wallMaterial
    );
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.x = room.size.width / 2;
    rightWall.position.y = room.size.height / 2;
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    group.add(rightWall);

    // Add doors
    room.doors.forEach((door) => {
      const doorMesh = new THREE.Mesh(
        new THREE.BoxGeometry(door.width, door.height, 0.1),
        new THREE.MeshStandardMaterial({
          color: 0x2a1a0a,
          roughness: 0.98,
          metalness: 0.05,
        })
      );
      doorMesh.position.copy(door.position);
      doorMesh.position.y += door.height / 2;
      doorMesh.rotation.y = door.rotation;
      doorMesh.castShadow = true;
      doorMesh.receiveShadow = true;
      group.add(doorMesh);

      // Add door handle
      const handle = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 16, 16),
        new THREE.MeshStandardMaterial({
          color: 0x999999,
          roughness: 0.6,
          metalness: 0.95,
        })
      );
      handle.position.copy(door.position);
      handle.position.y = door.position.y + door.height / 4;
      handle.position.x += Math.cos(door.rotation) * door.width * 0.3;
      handle.position.z += Math.sin(door.rotation) * door.width * 0.3;
      handle.castShadow = true;
      group.add(handle);
    });

    // Add room objects
    room.objects.forEach((obj) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(obj.scale.x, obj.scale.y, obj.scale.z),
        new THREE.MeshStandardMaterial({
          color: obj.color,
          roughness: 0.9,
          metalness: 0.1,
        })
      );
      mesh.position.copy(obj.position);
      mesh.rotation.copy(obj.rotation);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);

      // Add collision for objects
      collisionBoxesRef.current.push({
        min: new THREE.Vector3(
          obj.position.x - obj.scale.x / 2,
          obj.position.y - obj.scale.y / 2,
          obj.position.z - obj.scale.z / 2
        ),
        max: new THREE.Vector3(
          obj.position.x + obj.scale.x / 2,
          obj.position.y + obj.scale.y / 2,
          obj.position.z + obj.scale.z / 2
        ),
      });
    });

    // Add walls as collision boxes
    collisionBoxesRef.current.push(
      // Back wall
      { min: new THREE.Vector3(-room.size.width / 2, 0, -room.size.depth / 2 - 0.3), max: new THREE.Vector3(room.size.width / 2, room.size.height, -room.size.depth / 2 + 0.3) },
      // Front wall
      { min: new THREE.Vector3(-room.size.width / 2, 0, room.size.depth / 2 - 0.3), max: new THREE.Vector3(room.size.width / 2, room.size.height, room.size.depth / 2 + 0.3) },
      // Left wall
      { min: new THREE.Vector3(-room.size.width / 2 - 0.3, 0, -room.size.depth / 2), max: new THREE.Vector3(-room.size.width / 2 + 0.3, room.size.height, room.size.depth / 2) },
      // Right wall
      { min: new THREE.Vector3(room.size.width / 2 - 0.3, 0, -room.size.depth / 2), max: new THREE.Vector3(room.size.width / 2 + 0.3, room.size.height, room.size.depth / 2) }
    );

    // Add lights
    room.lights.forEach((light) => {
      const lightObj = new THREE.PointLight(light.color, light.intensity, light.range || 50);
      lightObj.position.copy(light.position);
      lightObj.castShadow = true;
      group.add(lightObj);
    });

    group.position.copy(room.position);
    sceneRef.current?.add(group);
    roomMeshesRef.current.set(roomKey, group);
  };

  const createFogParticles = (scene: THREE.Scene) => {
    const fogGeometry = new THREE.BufferGeometry();
    const fogPositions = [];
    for (let i = 0; i < 150; i++) {
      fogPositions.push(
        (Math.random() - 0.5) * 60,
        Math.random() * 8 + 1,
        (Math.random() - 0.5) * 60
      );
    }
    fogGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(fogPositions), 3));
    const fogMaterial = new THREE.PointsMaterial({
      color: 0x444455,
      size: 0.3,
      transparent: true,
      opacity: 0.3,
      sizeAttenuation: true,
    });
    const fogParticles = new THREE.Points(fogGeometry, fogMaterial);
    scene.add(fogParticles);
    fogRef.current = { geometry: fogGeometry, particles: fogParticles };
  };

  const checkRoomTransition = (x: number, z: number) => {
    const currentRoom = rooms[gameState.currentRoom];
    if (!currentRoom) return;

    const roomBounds = {
      minX: currentRoom.position.x - currentRoom.size.width / 2,
      maxX: currentRoom.position.x + currentRoom.size.width / 2,
      minZ: currentRoom.position.z - currentRoom.size.depth / 2,
      maxZ: currentRoom.position.z + currentRoom.size.depth / 2,
    };

    if (x < roomBounds.minX || x > roomBounds.maxX || z < roomBounds.minZ || z > roomBounds.maxZ) {
      // Check which room we're entering
      Object.entries(rooms).forEach(([key, room]) => {
        const bounds = {
          minX: room.position.x - room.size.width / 2,
          maxX: room.position.x + room.size.width / 2,
          minZ: room.position.z - room.size.depth / 2,
          maxZ: room.position.z + room.size.depth / 2,
        };

        if (x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ) {
          setGameState((prev) => ({ ...prev, currentRoom: key }));
        }
      });
    }
  };

  return (
    <div ref={containerRef} className="horror-game-container">
      {/* HUD */}
      <div className="hud">
        <div className="hud-top">
          <div className="hud-title">ABANDONED</div>
          <div className="hud-room">{gameState.currentRoom.toUpperCase()}</div>
        </div>

        <div className="hud-stats">
          <div className="stat">
            <span>HEALTH:</span>
            <div className="bar">
              <div className="fill" style={{ width: `${gameState.health}%` }} />
            </div>
            <span>{Math.round(gameState.health)}%</span>
          </div>
          <div className="stat">
            <span>SANITY:</span>
            <div className="bar">
              <div className="fill sanity" style={{ width: `${gameState.sanity}%` }} />
            </div>
            <span>{Math.round(gameState.sanity)}%</span>
          </div>
        </div>

        <div className="lantern-status">
          {gameState.hasLantern ? "🔦 LANTERN ON" : "🔦 LANTERN OFF"}
        </div>

        <div className="hud-controls">
          <div>WASD - Move</div>
          <div>MOUSE - Look</div>
          <div>L - Toggle Lantern</div>
          <div>ESC - Pause</div>
          <div>R - Restart</div>
        </div>
      </div>

      {/* Pause menu */}
      {gameState.isPaused && (
        <div className="pause-menu">
          <div className="pause-content">
            <h1>PAUSED</h1>
            <p>Press ESC to resume</p>
            <p>Press R to restart</p>
            <p style={{ marginTop: "20px", fontSize: "12px", opacity: 0.7 }}>
              Current location: {gameState.currentRoom.toUpperCase()}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default HorrorGameMultiRoom;
