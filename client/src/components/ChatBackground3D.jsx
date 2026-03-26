import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * ChatBackground3D
 * Renders the WeLe 3D logo (star + orbiting rings + particle field) 
 * as an interactive, draggable background inside the chat messages area.
 * Transparent background so messages appear on top.
 */
export default function ChatBackground3D({ orbitRef }) {
    const mountRef = useRef(null);

    useEffect(() => {
        const el = mountRef.current;
        if (!el) return;

        const w = el.clientWidth;
        const h = el.clientHeight;

        // ── Renderer ─────────────────────────────────────────────
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setSize(w, h);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.shadowMap.enabled = false;
        renderer.setClearColor(0x000000, 0); // fully transparent
        el.appendChild(renderer.domElement);
        // Canvas must NOT intercept pointer events — let the parent .messages div handle them
        renderer.domElement.style.pointerEvents = 'none';

        // ── Scene & Camera ────────────────────────────────────────
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
        camera.position.set(0, 2, 7);

        // ── Controls: attach to the messages div (via orbitRef) so dragging
        // anywhere in the chat background rotates the model
        const eventTarget = orbitRef?.current || el.parentElement || el;
        const controls = new OrbitControls(camera, eventTarget);
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.autoRotate = true;
        controls.autoRotateSpeed = 1.2;
        controls.enableZoom = false;
        controls.enablePan = false;

        // ── Lights ───────────────────────────────────────────────
        scene.add(new THREE.AmbientLight(0xffffff, 0.6));
        const p1 = new THREE.PointLight(0x00ff66, 2, 20);
        p1.position.set(3, 4, 3);
        scene.add(p1);
        const p2 = new THREE.PointLight(0x00cc55, 1.5, 20);
        p2.position.set(-3, -2, 4);
        scene.add(p2);

        // ── Materials ────────────────────────────────────────────
        const greenMat = new THREE.MeshStandardMaterial({
            color: 0x00d94e,
            emissive: 0x00aa33,
            emissiveIntensity: 0.3,
            metalness: 0.7,
            roughness: 0.2,
        });
        const glowMat = new THREE.MeshStandardMaterial({
            color: 0x00ff55,
            emissive: 0x00ff44,
            emissiveIntensity: 0.5,
            metalness: 0.8,
            roughness: 0.1,
        });

        // ── Star ─────────────────────────────────────────────────
        const logoGroup = new THREE.Group();
        scene.add(logoGroup);

        function fourPointStar(size, thickness) {
            const shape = new THREE.Shape();
            const w = size * 0.28;
            shape.moveTo(0, size);
            shape.quadraticCurveTo(w, w, size, 0);
            shape.quadraticCurveTo(w, -w, 0, -size);
            shape.quadraticCurveTo(-w, -w, -size, 0);
            shape.quadraticCurveTo(-w, w, 0, size);
            return new THREE.ExtrudeGeometry(shape, {
                depth: thickness, bevelEnabled: true,
                bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3,
            });
        }

        const star = new THREE.Mesh(fourPointStar(0.6, 0.28), glowMat);
        star.position.z = -0.14;
        logoGroup.add(star);

        // ── Rings ────────────────────────────────────────────────
        function arcRing(radius, tube, start, end) {
            const geo = new THREE.TorusGeometry(radius, tube, 16, 64, end - start);
            const m = new THREE.Mesh(geo, greenMat);
            m.rotation.z = start;
            return m;
        }

        const innerGroup = new THREE.Group();
        logoGroup.add(innerGroup);
        innerGroup.add(arcRing(1.2, 0.1, Math.PI * 0.15, Math.PI * 0.85));
        innerGroup.add(arcRing(1.2, 0.1, Math.PI * 1.15, Math.PI * 1.85));

        const outerGroup = new THREE.Group();
        logoGroup.add(outerGroup);
        outerGroup.add(arcRing(2.0, 0.13, Math.PI * -0.15, Math.PI * 0.65));
        outerGroup.add(arcRing(2.0, 0.13, Math.PI * 0.85, Math.PI * 1.65));

        // ── Orbiting dots ────────────────────────────────────────
        const dotGeo = new THREE.SphereGeometry(0.16, 24, 24);
        const bigGeo = new THREE.SphereGeometry(0.20, 24, 24);

        [[innerGroup, 1.2, Math.PI, bigGeo], [innerGroup, 1.2, 0, dotGeo],
         [outerGroup, 2.0, Math.PI * 0.75, bigGeo], [outerGroup, 2.0, Math.PI * 1.75, dotGeo]]
            .forEach(([group, r, angle, geo]) => {
                const dot = new THREE.Mesh(geo, glowMat);
                dot.position.set(r * Math.cos(angle), r * Math.sin(angle), 0);
                group.add(dot);
            });

        // ── Particles ────────────────────────────────────────────
        const COUNT = 500;
        const pos = new Float32Array(COUNT * 3);
        const vel = new Float32Array(COUNT * 3);
        for (let i = 0; i < COUNT; i++) {
            pos[i * 3]     = (Math.random() - 0.5) * 28;
            pos[i * 3 + 1] = (Math.random() - 0.5) * 28;
            pos[i * 3 + 2] = (Math.random() - 0.5) * 28;
            vel[i * 3]     = (Math.random() - 0.5) * 0.007;
            vel[i * 3 + 1] = (Math.random() - 0.5) * 0.007;
            vel[i * 3 + 2] = (Math.random() - 0.5) * 0.007;
        }
        const pGeo = new THREE.BufferGeometry();
        pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
            color: 0x00aa33, size: 0.05, transparent: true, opacity: 0.28, sizeAttenuation: true,
        }));
        scene.add(particles);

        // ── Animation ────────────────────────────────────────────
        const clock = new THREE.Clock();
        let animId;

        function animate() {
            animId = requestAnimationFrame(animate);
            const t = clock.getElapsedTime();

            const pulse = 1 + Math.sin(t * 2) * 0.05;
            star.scale.set(pulse, pulse, 1);
            outerGroup.rotation.z = -t * 0.38;
            innerGroup.rotation.z =  t * 0.55;
            glowMat.emissiveIntensity = 0.4 + Math.sin(t * 1.5) * 0.18;

            const arr = pGeo.attributes.position.array;
            for (let i = 0; i < COUNT; i++) {
                arr[i * 3]     += vel[i * 3];
                arr[i * 3 + 1] += vel[i * 3 + 1];
                arr[i * 3 + 2] += vel[i * 3 + 2];
                for (let a = 0; a < 3; a++) {
                    if (arr[i * 3 + a] > 14) arr[i * 3 + a] = -14;
                    if (arr[i * 3 + a] < -14) arr[i * 3 + a] = 14;
                }
            }
            pGeo.attributes.position.needsUpdate = true;
            particles.rotation.y = t * 0.004;

            controls.update();
            renderer.render(scene, camera);
        }
        animate();

        // ── Resize ───────────────────────────────────────────────
        const ro = new ResizeObserver(() => {
            const nw = el.clientWidth;
            const nh = el.clientHeight;
            camera.aspect = nw / nh;
            camera.updateProjectionMatrix();
            renderer.setSize(nw, nh);
        });
        ro.observe(el);

        // ── Cleanup ──────────────────────────────────────────────
        return () => {
            cancelAnimationFrame(animId);
            ro.disconnect();
            controls.dispose();
            renderer.dispose();
            if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
        };
    }, []);

    return (
        <div
            ref={mountRef}
            style={{
                position: 'absolute',
                inset: 0,
                zIndex: 0,
                pointerEvents: 'none',  // canvas never blocks — orbitRef target handles events
                overflow: 'hidden',
            }}
        />
    );
}
