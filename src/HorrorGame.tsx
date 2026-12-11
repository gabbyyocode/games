import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import "./HorrorGame.css";

interface GameState {
  isPaused: boolean;
  health: number;
  sanity: number;
  hasLantern: boolean;
}

const HorrorGame: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const playerRef = useRef({ x: 0, y: 1.6, z: 5, pitch: 0, yaw: 0 });
  const keysRef = useRef<Record<string, boolean>>({});
  const fogRef = useRef<{ geometry: THREE.BufferGeometry; particles: THREE.Points } | null>(null);
  const lightsRef = useRef<{ main: THREE.PointLight; emergency: THREE.PointLight } | null>(null);
  const collisionBoxesRef = useRef<{ min: THREE.Vector3; max: THREE.Vector3 }[]>([]);
  const [gameState, setGameState] = useState<GameState>({
    isPaused: false,
    health: 100,
    sanity: 100,
    hasLantern: true,
  });

  useEffect(() => {
    if (!containerRef.current) return;

    // Initialize scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f0f15);
    scene.fog = new THREE.Fog(0x1a2a3a, 15, 80); // Blueish fog for atmosphere
    sceneRef.current = scene;

    // Camera (first-person view)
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

    // Lighting - cinematic horror atmosphere with strong contrast
    const ambientLight = new THREE.AmbientLight(0x1a2a3a, 0.4); // Very subtle ambient
    scene.add(ambientLight);

    // Main flickering practical light (broken overhead fixture)
    const mainLight = new THREE.PointLight(0xff9944, 2.2, 150);
    mainLight.position.set(5, 7, -2);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.width = 2048;
    mainLight.shadow.mapSize.height = 2048;
    mainLight.shadow.camera.far = 100;
    mainLight.shadow.bias = -0.0001;
    scene.add(mainLight);

    // Distant eerie blue-tinted light (window or distant threat)
    const distantLight = new THREE.DirectionalLight(0x334466, 0.5);
    distantLight.position.set(-20, 15, -30);
    distantLight.castShadow = true;
    distantLight.shadow.mapSize.width = 2048;
    distantLight.shadow.mapSize.height = 2048;
    scene.add(distantLight);

    // Red emergency light in corner (adds color and unease)
    const emergencyLight = new THREE.PointLight(0x991111, 0.8, 80);
    emergencyLight.position.set(-8, 2, 8);
    scene.add(emergencyLight);

    // Store lights for flickering animation
    lightsRef.current = { main: mainLight, emergency: emergencyLight };

    // Build the room - abandoned building aesthetic with better materials
    const floorGeometry = new THREE.PlaneGeometry(30, 30);
    const floorMaterial = new THREE.MeshStandardMaterial({
      color: 0x2a2a2a, // Dirty concrete
      roughness: 0.95,
      metalness: 0.1,
      normalScale: new THREE.Vector2(0.5, 0.5),
    });
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Ceiling - stained and deteriorating
    const ceilingGeometry = new THREE.PlaneGeometry(30, 30);
    const ceilingMaterial = new THREE.MeshStandardMaterial({
      color: 0x1a1a1f,
      roughness: 0.98,
      metalness: 0,
    });
    const ceiling = new THREE.Mesh(ceilingGeometry, ceilingMaterial);
    ceiling.position.y = 10;
    ceiling.rotation.x = Math.PI / 2;
    ceiling.receiveShadow = true;
    scene.add(ceiling);

    // Walls - peeling paint, water damage
    const wallMaterial = new THREE.MeshStandardMaterial({
      color: 0x3a3a3a,
      roughness: 0.92,
      metalness: 0.05,
    });

    const wallGeometry = new THREE.PlaneGeometry(30, 10);

    // Back wall
    const backWall = new THREE.Mesh(wallGeometry, wallMaterial);
    backWall.position.z = -15;
    backWall.position.y = 5;
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    scene.add(backWall);

    // Add water stains to back wall
    const stainGeometry = new THREE.PlaneGeometry(8, 6);
    const stainMaterial = new THREE.MeshStandardMaterial({
      color: 0x4a5a6a,
      roughness: 0.85,
      metalness: 0,
      transparent: true,
      opacity: 0.6,
    });
    const stain = new THREE.Mesh(stainGeometry, stainMaterial);
    stain.position.set(0, 4, -14.8);
    stain.receiveShadow = true;
    scene.add(stain);

    // Front wall (open to corridor)
    const frontWall = new THREE.Mesh(wallGeometry, wallMaterial);
    frontWall.position.z = 15;
    frontWall.position.y = 5;
    frontWall.castShadow = true;
    frontWall.receiveShadow = true;
    scene.add(frontWall);

    // Left wall
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), wallMaterial);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.x = -15;
    leftWall.position.y = 5;
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    // Right wall
    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), wallMaterial);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.x = 15;
    rightWall.position.y = 5;
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    scene.add(rightWall);

    // Add collision boxes for walls (prevents player from walking through them)
    collisionBoxesRef.current = [
      // Back wall
      { min: new THREE.Vector3(-15, 0, -15.3), max: new THREE.Vector3(15, 10, -14.7) },
      // Front wall
      { min: new THREE.Vector3(-15, 0, 14.7), max: new THREE.Vector3(15, 10, 15.3) },
      // Left wall
      { min: new THREE.Vector3(-15.3, 0, -15), max: new THREE.Vector3(-14.7, 10, 15) },
      // Right wall
      { min: new THREE.Vector3(14.7, 0, -15), max: new THREE.Vector3(15.3, 10, 15) },
    ];

    // Add some environmental detail - broken chair
    const chairGeometry = new THREE.BoxGeometry(1, 0.5, 1);
    const chairMaterial = new THREE.MeshStandardMaterial({
      color: 0x4a3728,
      roughness: 0.95,
      metalness: 0.1,
    });
    const chair = new THREE.Mesh(chairGeometry, chairMaterial);
    chair.position.set(5, 0.25, -5);
    chair.castShadow = true;
    chair.receiveShadow = true;
    chair.rotation.z = 0.3;
    scene.add(chair);

    // Add broken chair leg (metal)
    const legGeometry = new THREE.CylinderGeometry(0.05, 0.05, 2, 8);
    const metalMaterial = new THREE.MeshStandardMaterial({
      color: 0x555555,
      roughness: 0.7,
      metalness: 0.8,
    });
    const chairLeg = new THREE.Mesh(legGeometry, metalMaterial);
    chairLeg.position.set(6.2, 0.5, -5.3);
    chairLeg.rotation.z = 0.5;
    chairLeg.castShadow = true;
    chairLeg.receiveShadow = true;
    scene.add(chairLeg);

    // Add a table
    const tableGeometry = new THREE.BoxGeometry(3, 0.1, 2);
    const woodMaterial = new THREE.MeshStandardMaterial({
      color: 0x5a4a38,
      roughness: 0.88,
      metalness: 0.05,
    });
    const table = new THREE.Mesh(tableGeometry, woodMaterial);
    table.position.set(-5, 0.75, -5);
    table.castShadow = true;
    table.receiveShadow = true;
    scene.add(table);

    // Add scattered objects on table
    const objectGeometry = new THREE.BoxGeometry(0.3, 0.2, 0.3);
    const objectMaterial = new THREE.MeshStandardMaterial({
      color: 0x6a5a4a,
      roughness: 0.9,
      metalness: 0.1,
    });
    
    for (let i = 0; i < 3; i++) {
      const obj = new THREE.Mesh(objectGeometry, objectMaterial);
      obj.position.set(-5 + (i - 1) * 0.5, 0.95, -5 + (i - 1) * 0.3);
      obj.rotation.set(Math.random() * 0.3, Math.random() * Math.PI, Math.random() * 0.2);
      obj.castShadow = true;
      obj.receiveShadow = true;
      scene.add(obj);
    }

    // Add a door-like structure with more detail
    const doorGeometry = new THREE.BoxGeometry(2, 4, 0.2);
    const doorMaterial = new THREE.MeshStandardMaterial({
      color: 0x2a1a0a,
      roughness: 0.98,
      metalness: 0.05,
    });
    const door = new THREE.Mesh(doorGeometry, doorMaterial);
    door.position.set(0, 2, -14.9);
    door.castShadow = true;
    door.receiveShadow = true;
    scene.add(door);

    // Add door handle (metal)
    const handleGeometry = new THREE.SphereGeometry(0.08, 16, 16);
    const handleMaterial = new THREE.MeshStandardMaterial({
      color: 0x999999,
      roughness: 0.6,
      metalness: 0.95,
    });
    const handle = new THREE.Mesh(handleGeometry, handleMaterial);
    handle.position.set(0.9, 2, -14.7);
    handle.castShadow = true;
    scene.add(handle);

    // Add volumetric fog effect with fog-like particles
    const fogGeometry = new THREE.BufferGeometry();
    const fogPositions = [];
    for (let i = 0; i < 100; i++) {
      fogPositions.push(
        (Math.random() - 0.5) * 30,
        Math.random() * 8 + 1,
        (Math.random() - 0.5) * 30
      );
    }
    fogGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(fogPositions), 3));
    const fogMaterial = new THREE.PointsMaterial({
      color: 0x444455,
      size: 0.3,
      transparent: true,
      opacity: 0.3,
      sizeAttenuation: true,
    });
    const fogParticles = new THREE.Points(fogGeometry, fogMaterial);
    scene.add(fogParticles);

    // Store fog references for animation
    fogRef.current = { geometry: fogGeometry, particles: fogParticles };

    // Handle input
    const handleKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = true;

      if (e.key === "Escape") {
        setGameState((prev) => ({ ...prev, isPaused: !prev.isPaused }));
      }

      if (e.key === "r" || e.key === "R") {
        // Restart game
        playerRef.current = { x: 0, y: 1.6, z: 5, pitch: 0, yaw: 0 };
        setGameState({ isPaused: false, health: 100, sanity: 100, hasLantern: true });
      }

      if (e.key === "l" || e.key === "L") {
        // Toggle lantern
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

      // Clamp pitch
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

      if (!gameState.isPaused) {
        // Flickering light effect for horror atmosphere
        if (lightsRef.current) {
          const flicker = Math.random();
          if (flicker < 0.02) {
            // 2% chance each frame to flicker
            lightsRef.current.main.intensity = 0.5 + Math.random() * 1.5;
          } else {
            // Smoothly return to normal
            lightsRef.current.main.intensity += (2.0 - lightsRef.current.main.intensity) * 0.05;
          }

          // Emergency light pulsing
          const pulse = Math.sin(Date.now() * 0.003) * 0.3 + 0.7;
          lightsRef.current.emergency.intensity = pulse;
        }

        // Animate fog particles slowly
        if (fogRef.current) {
          fogRef.current.particles.rotation.y += 0.00005;
          const positionAttribute = fogRef.current.geometry.getAttribute('position');
          const positions = positionAttribute.array as Float32Array;
          for (let i = 1; i < positions.length; i += 3) {
            positions[i] = (positions[i] + 0.0005) % 10;
          }
          positionAttribute.needsUpdate = true;
        }

        // Player movement
        const speed = 0.08; // Reduced from 0.15 for more controlled movement
        const direction = new THREE.Vector3();
        const playerRadius = 0.4; // Collision radius

        if (keysRef.current["w"]) direction.z -= 1;
        if (keysRef.current["s"]) direction.z += 1;
        if (keysRef.current["a"]) direction.x -= 1;
        if (keysRef.current["d"]) direction.x += 1;

        // Normalize direction to prevent faster diagonal movement
        if (direction.length() > 0) {
          direction.normalize();
        }

        // Apply rotation to movement direction
        const cos = Math.cos(playerRef.current.yaw);
        const sin = Math.sin(playerRef.current.yaw);
        const moveX = direction.x * cos - direction.z * sin;
        const moveZ = direction.x * sin + direction.z * cos;

        // Calculate new position
        const newX = playerRef.current.x + moveX * speed;
        const newZ = playerRef.current.z + moveZ * speed;

        // Collision detection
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

        // Update camera position and rotation
        camera.position.set(playerRef.current.x, playerRef.current.y, playerRef.current.z);

        const euler = new THREE.Euler(playerRef.current.pitch, playerRef.current.yaw, 0, "YXZ");
        camera.quaternion.setFromEuler(euler);

        // Fade lantern light based on state (player-held lantern)
        if (lightsRef.current) {
          if (gameState.hasLantern) {
            // Add a local lantern light near the camera
            lightsRef.current.main.intensity = 2.2 + Math.sin(Date.now() * 0.001) * 0.4;
          } else {
            lightsRef.current.main.intensity = 0.3;
          }
        }

        // Gradually decrease sanity in darkness
        const distanceFromLight = Math.sqrt(
          Math.pow(playerRef.current.x - 5, 2) +
          Math.pow(playerRef.current.z - 5, 2)
        );
        if (distanceFromLight > 20) {
          setGameState((prev) => ({
            ...prev,
            sanity: Math.max(0, prev.sanity - 0.02),
          }));
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    // Handle window resize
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
  }, [gameState.isPaused, gameState.hasLantern]);

  return (
    <div ref={containerRef} className="horror-game-container">
      {/* HUD */}
      <div className="hud">
        <div className="hud-top">
          <div className="hud-title">ABANDONED</div>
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
          </div>
        </div>
      )}
    </div>
  );
};

export default HorrorGame;
