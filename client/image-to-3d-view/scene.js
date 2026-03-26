import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// Scene setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe6ffe6);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.5;

// Lights
const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
scene.add(ambientLight);

const pointLight1 = new THREE.PointLight(0x00ff66, 2, 20);
pointLight1.position.set(3, 4, 3);
scene.add(pointLight1);

const pointLight2 = new THREE.PointLight(0x00cc55, 1.5, 20);
pointLight2.position.set(-3, -2, 4);
scene.add(pointLight2);

const pointLight3 = new THREE.PointLight(0x00ff99, 1, 15);
pointLight3.position.set(0, -3, -3);
scene.add(pointLight3);

// Green material
const greenMat = new THREE.MeshStandardMaterial({
  color: 0x00d94e,
  emissive: 0x00aa33,
  emissiveIntensity: 0.3,
  metalness: 0.7,
  roughness: 0.2,
});

const greenGlowMat = new THREE.MeshStandardMaterial({
  color: 0x00ff55,
  emissive: 0x00ff44,
  emissiveIntensity: 0.6,
  metalness: 0.8,
  roughness: 0.1,
});

// Central group
const logoGroup = new THREE.Group();
scene.add(logoGroup);

// --- 4-Point Star (center) ---
function createFourPointStar(size, thickness) {
  const shape = new THREE.Shape();
  const s = size;
  const w = s * 0.28;

  shape.moveTo(0, s);
  shape.quadraticCurveTo(w, w, s, 0);
  shape.quadraticCurveTo(w, -w, 0, -s);
  shape.quadraticCurveTo(-w, -w, -s, 0);
  shape.quadraticCurveTo(-w, w, 0, s);

  const extrudeSettings = {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 4,
  };

  return new THREE.ExtrudeGeometry(shape, extrudeSettings);
}

const starGeo = createFourPointStar(0.65, 0.3);
const star = new THREE.Mesh(starGeo, greenGlowMat);
star.position.z = -0.15;
logoGroup.add(star);

// --- Torus rings (orbits) ---
function createArcRing(radius, tube, arcStart, arcEnd) {
  const arc = arcEnd - arcStart;
  const geo = new THREE.TorusGeometry(radius, tube, 16, 64, arc);
  const mesh = new THREE.Mesh(geo, greenMat);
  mesh.rotation.z = arcStart;
  return mesh;
}

// Inner ring group - rotates counter-clockwise
const innerRingGroup = new THREE.Group();
innerRingGroup.name = 'innerRingGroup';
logoGroup.add(innerRingGroup);

const innerRadius = 1.3;
const innerTube = 0.12;

const innerArc1 = createArcRing(innerRadius, innerTube, Math.PI * 0.15, Math.PI * 0.85);
innerRingGroup.add(innerArc1);

const innerArc2 = createArcRing(innerRadius, innerTube, Math.PI * 1.15, Math.PI * 1.85);
innerRingGroup.add(innerArc2);

// Outer ring group - rotates clockwise
const outerRingGroup = new THREE.Group();
outerRingGroup.name = 'outerRingGroup';
logoGroup.add(outerRingGroup);

const outerRadius = 2.2;
const outerTube = 0.15;

const outerArc1 = createArcRing(outerRadius, outerTube, Math.PI * -0.15, Math.PI * 0.65);
outerRingGroup.add(outerArc1);

const outerArc2 = createArcRing(outerRadius, outerTube, Math.PI * 0.85, Math.PI * 1.65);
outerRingGroup.add(outerArc2);

// --- Orbiting spheres (dots on the rings) ---
const sphereGeo = new THREE.SphereGeometry(0.18, 32, 32);
const largeSphereGeo = new THREE.SphereGeometry(0.22, 32, 32);

// Inner ring dots - attached to inner ring group
const innerDot1 = new THREE.Mesh(largeSphereGeo, greenGlowMat);
innerDot1.name = 'innerDot1';
innerDot1.position.set(
  innerRadius * Math.cos(Math.PI * 1.0),
  innerRadius * Math.sin(Math.PI * 1.0),
  0
);
innerRingGroup.add(innerDot1);

const innerDot2 = new THREE.Mesh(sphereGeo, greenGlowMat);
innerDot2.name = 'innerDot2';
innerDot2.position.set(
  innerRadius * Math.cos(Math.PI * 0.0),
  innerRadius * Math.sin(Math.PI * 0.0),
  0
);
innerRingGroup.add(innerDot2);

// Outer ring dots - attached to outer ring group
const outerDot1 = new THREE.Mesh(largeSphereGeo, greenGlowMat);
outerDot1.name = 'outerDot1';
outerDot1.position.set(
  outerRadius * Math.cos(Math.PI * 0.75),
  outerRadius * Math.sin(Math.PI * 0.75),
  0
);
outerRingGroup.add(outerDot1);

const outerDot2 = new THREE.Mesh(sphereGeo, greenGlowMat);
outerDot2.name = 'outerDot2';
outerDot2.position.set(
  outerRadius * Math.cos(Math.PI * 1.75),
  outerRadius * Math.sin(Math.PI * 1.75),
  0
);
outerRingGroup.add(outerDot2);

// --- Particle field background ---
const particleCount = 600;
const particleGeo = new THREE.BufferGeometry();
const particlePositions = new Float32Array(particleCount * 3);
const particleSizes = new Float32Array(particleCount);

const particleVelocities = new Float32Array(particleCount * 3);

for (let i = 0; i < particleCount; i++) {
  particlePositions[i * 3] = (Math.random() - 0.5) * 30;
  particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 30;
  particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 30;
  particleSizes[i] = Math.random() * 2 + 0.5;

  particleVelocities[i * 3] = (Math.random() - 0.5) * 0.008;
  particleVelocities[i * 3 + 1] = (Math.random() - 0.5) * 0.008;
  particleVelocities[i * 3 + 2] = (Math.random() - 0.5) * 0.008;
}

particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
particleGeo.setAttribute('size', new THREE.BufferAttribute(particleSizes, 1));

const particleMat = new THREE.PointsMaterial({
  color: 0x00aa33,
  size: 0.05,
  transparent: true,
  opacity: 0.35,
  sizeAttenuation: true,
});

const particles = new THREE.Points(particleGeo, particleMat);
scene.add(particles);



// --- Animation ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  // Star pulse
  const pulse = 1 + Math.sin(t * 2) * 0.05;
  star.scale.set(pulse, pulse, 1);

  // Outer ring rotates clockwise
  outerRingGroup.rotation.z = -t * 0.4;

  // Inner ring rotates counter-clockwise
  innerRingGroup.rotation.z = t * 0.6;

  // Glow pulse
  greenGlowMat.emissiveIntensity = 0.4 + Math.sin(t * 1.5) * 0.2;

  // Animate particles individually
  const positions = particleGeo.attributes.position.array;
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] += particleVelocities[i * 3];
    positions[i * 3 + 1] += particleVelocities[i * 3 + 1];
    positions[i * 3 + 2] += particleVelocities[i * 3 + 2];

    // Wrap around bounds
    for (let axis = 0; axis < 3; axis++) {
      if (positions[i * 3 + axis] > 15) positions[i * 3 + axis] = -15;
      if (positions[i * 3 + axis] < -15) positions[i * 3 + axis] = 15;
    }
  }
  particleGeo.attributes.position.needsUpdate = true;

  particles.rotation.y = t * 0.005;
  particles.rotation.x = t * 0.003;

  controls.update();
  renderer.render(scene, camera);
}

animate();

// Handle resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});