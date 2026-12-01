import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface PointerRef {
  x: number;
  y: number;
}

/** Deterministic Fibonacci sphere node distribution + nearby edge connections. */
function buildNeuralGraph(nodeCount = 44, radius = 2.15, maxDist = 1.25) {
  const nodes: THREE.Vector3[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < nodeCount; i++) {
    const y = 1 - (i / (nodeCount - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const theta = goldenAngle * i;
    // Slight radial variation for an organic latent-space feel
    const scale = radius * (0.86 + ((i * 37) % 10) * 0.025);
    nodes.push(new THREE.Vector3(Math.cos(theta) * r * scale, y * scale, Math.sin(theta) * r * scale));
  }

  const edgePositions: number[] = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i]!;
      const b = nodes[j]!;
      if (a.distanceTo(b) <= maxDist) {
        edgePositions.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
    }
  }

  return {
    nodes,
    edgeArray: new Float32Array(edgePositions),
  };
}

function NeuralCluster({ pointerRef }: { pointerRef: React.RefObject<PointerRef> }) {
  const groupRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const packet1Ref = useRef<THREE.Mesh>(null);
  const packet2Ref = useRef<THREE.Mesh>(null);
  const nodesMeshRef = useRef<THREE.InstancedMesh>(null);

  const { nodes, edgeArray } = useMemo(() => buildNeuralGraph(46, 2.2, 1.32), []);

  const edgeGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(edgeArray, 3));
    return geo;
  }, [edgeArray]);

  useEffect(() => {
    if (!nodesMeshRef.current) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    nodes.forEach((pos, idx) => {
      dummy.position.copy(pos);
      const s = idx % 5 === 0 ? 1.45 : idx % 2 === 0 ? 1.0 : 0.78;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      nodesMeshRef.current!.setMatrixAt(idx, dummy.matrix);

      // Alternate between DSC royal blue, sky cyan, and deep slate-indigo
      if (idx % 5 === 0) {
        color.set("#0052cc");
      } else if (idx % 3 === 0) {
        color.set("#0ea5e9");
      } else {
        color.set("#3b82f6");
      }
      nodesMeshRef.current!.setColorAt(idx, color);
    });

    nodesMeshRef.current.instanceMatrix.needsUpdate = true;
    if (nodesMeshRef.current.instanceColor) {
      nodesMeshRef.current.instanceColor.needsUpdate = true;
    }
  }, [nodes]);

  useEffect(() => {
    return () => {
      edgeGeometry.dispose();
    };
  }, [edgeGeometry]);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (groupRef.current) {
      const targetRotY = t * 0.14 + pointerRef.current.x * 0.35;
      const targetRotX = Math.sin(t * 0.22) * 0.12 - pointerRef.current.y * 0.25;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, Math.min(1, delta * 3));
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotX, Math.min(1, delta * 3));
      groupRef.current.position.y = Math.sin(t * 0.7) * 0.08;
    }

    if (ring1Ref.current) {
      ring1Ref.current.rotation.z = t * 0.22;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z = -t * 0.18;
    }

    if (packet1Ref.current) {
      const a1 = t * 1.15;
      packet1Ref.current.position.set(Math.cos(a1) * 2.85, Math.sin(a1) * 2.85, 0);
    }
    if (packet2Ref.current) {
      const a2 = -t * 0.95 + 1.4;
      packet2Ref.current.position.set(Math.cos(a2) * 3.15, Math.sin(a2) * 3.15, 0);
    }
  });

  return (
    <group ref={groupRef} position={[1.55, 0.15, 0]}>
      {/* Crisp outer geodesic tensor wireframe */}
      <mesh>
        <icosahedronGeometry args={[2.38, 1]} />
        <meshBasicMaterial color="#0052cc" wireframe transparent opacity={0.14} />
      </mesh>

      {/* Latent-space edges */}
      <lineSegments geometry={edgeGeometry}>
        <lineBasicMaterial color="#2563eb" transparent opacity={0.24} />
      </lineSegments>

      {/* Neural nodes */}
      <instancedMesh ref={nodesMeshRef} args={[undefined, undefined, nodes.length]}>
        <sphereGeometry args={[0.055, 14, 14]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      {/* Subtle inner data core */}
      <mesh>
        <octahedronGeometry args={[0.72, 0]} />
        <meshBasicMaterial color="#0052cc" wireframe transparent opacity={0.2} />
      </mesh>

      {/* Orbiting Ring 1 + Data Packet */}
      <group rotation={[Math.PI / 3, -Math.PI / 6, 0]}>
        <mesh ref={ring1Ref}>
          <torusGeometry args={[2.85, 0.012, 12, 96]} />
          <meshBasicMaterial color="#0052cc" transparent opacity={0.22} />
        </mesh>
        <mesh ref={packet1Ref}>
          <sphereGeometry args={[0.065, 12, 12]} />
          <meshBasicMaterial color="#0052cc" />
        </mesh>
      </group>

      {/* Orbiting Ring 2 + Data Packet */}
      <group rotation={[-Math.PI / 3.5, Math.PI / 5, 0.4]}>
        <mesh ref={ring2Ref}>
          <torusGeometry args={[3.15, 0.01, 12, 96]} />
          <meshBasicMaterial color="#0ea5e9" transparent opacity={0.2} />
        </mesh>
        <mesh ref={packet2Ref}>
          <sphereGeometry args={[0.055, 12, 12]} />
          <meshBasicMaterial color="#0ea5e9" />
        </mesh>
      </group>
    </group>
  );
}

export const HeroNeuralBackdrop: React.FC = () => {
  const [mounted, setMounted] = useState(false);
  const pointerRef = useRef<PointerRef>({ x: 0, y: 0 });

  useEffect(() => {
    setMounted(true);
    const onMove = (e: MouseEvent) => {
      pointerRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, []);

  if (!mounted) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none"
      style={{
        maskImage: "radial-gradient(ellipse 85% 85% at 68% 45%, black 35%, transparent 92%)",
        WebkitMaskImage: "radial-gradient(ellipse 85% 85% at 68% 45%, black 35%, transparent 92%)",
      }}
    >
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 6.2], fov: 46 }}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
        style={{ pointerEvents: "none" }}
      >
        <NeuralCluster pointerRef={pointerRef} />
      </Canvas>
    </div>
  );
};
