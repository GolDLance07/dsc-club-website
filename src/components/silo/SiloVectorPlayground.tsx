import React, { useEffect, useRef, useState } from "react";
import { Sparkles, Crosshair, Cpu, Activity } from "lucide-react";
import { Reveal, SectionLabel } from "@/components/site/Editorial";

interface EmbeddingNode {
  id: string;
  label: string;
  cluster: "LLMs & Agents" | "Computer Vision" | "Data Engineering" | "Interactive Web3D";
  color: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  radius: number;
}

interface PresetQuery {
  label: string;
  cluster: EmbeddingNode["cluster"];
  tx: number;
  ty: number;
}

const PRESET_QUERIES: PresetQuery[] = [
  { label: "Multimodal RAG", cluster: "LLMs & Agents", tx: -0.45, ty: -0.35 },
  { label: "YOLOv10 Vision", cluster: "Computer Vision", tx: 0.48, ty: -0.32 },
  { label: "Kafka Streaming", cluster: "Data Engineering", tx: -0.42, ty: 0.38 },
  { label: "GLSL Web3D", cluster: "Interactive Web3D", tx: 0.46, ty: 0.36 },
];

const CLUSTER_SEEDS: Array<{
  cluster: EmbeddingNode["cluster"];
  color: string;
  cx: number;
  cy: number;
  cz: number;
  labels: string[];
}> = [
  {
    cluster: "LLMs & Agents",
    color: "#0052cc",
    cx: -0.46,
    cy: -0.34,
    cz: 0.15,
    labels: ["Transformers", "LoRA Fine-Tune", "Tool Agents", "Vector RAG", "RLHF", "Embeddings", "vLLM"],
  },
  {
    cluster: "Computer Vision",
    color: "#0284c7",
    cx: 0.46,
    cy: -0.32,
    cz: -0.1,
    labels: ["ViT-Large", "YOLOv10", "SAM-2", "Depth Est.", "3D Gaussian", "OCR Net", "Pose Track"],
  },
  {
    cluster: "Data Engineering",
    color: "#2563eb",
    cx: -0.44,
    cy: 0.36,
    cz: -0.12,
    labels: ["Apache Spark", "Kafka Stream", "pgvector", "dbt Models", "DuckDB", "Airflow", "Lakehouse"],
  },
  {
    cluster: "Interactive Web3D",
    color: "#4f46e5",
    cx: 0.45,
    cy: 0.35,
    cz: 0.18,
    labels: ["Three.js", "GLSL Shaders", "WebGPU", "R3F", "GSAP Scrub", "Spring Physics", "Canvas2D"],
  },
];

function createNodes(): EmbeddingNode[] {
  const nodes: EmbeddingNode[] = [];
  CLUSTER_SEEDS.forEach((seed, sIdx) => {
    seed.labels.forEach((label, lIdx) => {
      const angle = (lIdx / seed.labels.length) * Math.PI * 2 + sIdx * 0.7;
      const spread = 0.14 + (lIdx % 3) * 0.06;
      nodes.push({
        id: `${seed.cluster}-${lIdx}`,
        label,
        cluster: seed.cluster,
        color: seed.color,
        x: seed.cx + Math.cos(angle) * spread,
        y: seed.cy + Math.sin(angle) * spread,
        z: seed.cz + Math.sin(angle * 2) * 0.18,
        vx: (Math.random() - 0.5) * 0.0005,
        vy: (Math.random() - 0.5) * 0.0005,
        radius: lIdx === 0 ? 6.5 : 4.5,
      });
    });
  });
  return nodes;
}

interface MatchItem {
  label: string;
  cluster: string;
  score: number;
  color: string;
}

export const SiloVectorPlayground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const nodesRef = useRef<EmbeddingNode[]>(createNodes());
  const probeRef = useRef<{ x: number; y: number; tx: number; ty: number; active: boolean }>({
    x: -0.45,
    y: -0.35,
    tx: -0.45,
    ty: -0.35,
    active: false,
  });
  const ripplesRef = useRef<Array<{ x: number; y: number; r: number; alpha: number }>>([]);

  const [activePreset, setActivePreset] = useState<string>("Multimodal RAG");
  const [telemetry, setTelemetry] = useState<{
    topCluster: string;
    confidence: number;
    coords: [number, number, number];
    matches: MatchItem[];
  }>({
    topCluster: "LLMs & Agents",
    confidence: 96.4,
    coords: [-0.45, -0.35, 0.18],
    matches: [
      { label: "Vector RAG", cluster: "LLMs & Agents", score: 96.4, color: "#0052cc" },
      { label: "Transformers", cluster: "LLMs & Agents", score: 93.1, color: "#0052cc" },
      { label: "Embeddings", cluster: "LLMs & Agents", score: 90.8, color: "#0052cc" },
    ],
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    let frameCount = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const cx = w / 2;
      const cy = h / 2;
      const scale = Math.min(w, h) * 0.44;
      frameCount++;

      // Smoothly ease probe toward target
      const probe = probeRef.current;
      probe.x += (probe.tx - probe.x) * 0.12;
      probe.y += (probe.ty - probe.y) * 0.12;

      ctx.clearRect(0, 0, w, h);

      // Subtle architectural dot grid
      ctx.fillStyle = "rgba(15, 23, 42, 0.08)";
      const step = 28;
      for (let gx = step / 2; gx < w; gx += step) {
        for (let gy = step / 2; gy < h; gy += step) {
          ctx.fillRect(gx, gy, 1.2, 1.2);
        }
      }

      // Crosshair axes
      ctx.strokeStyle = "rgba(0, 82, 204, 0.10)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, 16);
      ctx.lineTo(cx, h - 16);
      ctx.moveTo(16, cy);
      ctx.lineTo(w - 16, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      const nodes = nodesRef.current;
      const t = frameCount * 0.012;

      // Project nodes & compute distance to probe
      const projected = nodes.map((n) => {
        if (!reduceMotion) {
          n.x += n.vx;
          n.y += n.vy;
          if (Math.abs(n.x) > 0.85) n.vx *= -1;
          if (Math.abs(n.y) > 0.78) n.vy *= -1;
        }
        const wobbleX = reduceMotion ? 0 : Math.sin(t + n.z * 5) * 0.012;
        const wobbleY = reduceMotion ? 0 : Math.cos(t + n.x * 4) * 0.012;
        const nx = n.x + wobbleX;
        const ny = n.y + wobbleY;
        const depth = 1 + n.z * 0.25;
        const sx = cx + nx * scale * depth;
        const sy = cy + ny * scale * depth;
        const dx = nx - probe.x;
        const dy = ny - probe.y;
        const dist = Math.hypot(dx, dy);
        return { node: n, sx, sy, dist, depth };
      });

      // Sort by nearest to probe
      const sorted = [...projected].sort((a, b) => a.dist - b.dist);
      const nearest = sorted.slice(0, 5);
      const probeSx = cx + probe.x * scale;
      const probeSy = cy + probe.y * scale;

      // Draw cluster links between close siblings
      ctx.lineWidth = 1;
      for (let i = 0; i < projected.length; i++) {
        for (let j = i + 1; j < projected.length; j++) {
          const a = projected[i];
          const b = projected[j];
          if (!a || !b || a.node.cluster !== b.node.cluster) continue;
          const d = Math.hypot(a.sx - b.sx, a.sy - b.sy);
          if (d < scale * 0.42) {
            ctx.strokeStyle = "rgba(0, 82, 204, 0.12)";
            ctx.beginPath();
            ctx.moveTo(a.sx, a.sy);
            ctx.lineTo(b.sx, b.sy);
            ctx.stroke();
          }
        }
      }

      // Draw animated similarity beams from probe to top 5 nearest nodes
      nearest.forEach((item, idx) => {
        const strength = Math.max(0.15, 1 - item.dist * 1.4);
        ctx.strokeStyle = `rgba(0, 82, 204, ${(strength * (idx === 0 ? 0.85 : 0.45)).toFixed(2)})`;
        ctx.lineWidth = idx === 0 ? 2 : 1.2;
        ctx.beginPath();
        ctx.moveTo(probeSx, probeSy);
        ctx.lineTo(item.sx, item.sy);
        ctx.stroke();

        // Moving pulse dot along beam
        if (!reduceMotion) {
          const progress = ((frameCount * 0.025 + idx * 0.2) % 1);
          const px = probeSx + (item.sx - probeSx) * progress;
          const py = probeSy + (item.sy - probeSy) * progress;
          ctx.fillStyle = "#0052cc";
          ctx.beginPath();
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Draw click shockwave ripples
      ripplesRef.current = ripplesRef.current.filter((rip) => rip.alpha > 0.02);
      for (const rip of ripplesRef.current) {
        rip.r += 4.5;
        rip.alpha *= 0.94;
        ctx.strokeStyle = `rgba(0, 82, 204, ${rip.alpha.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, rip.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw nodes
      const nearestIds = new Set(nearest.map((n) => n.node.id));
      for (const p of projected) {
        const isHot = nearestIds.has(p.node.id);
        const r = p.node.radius * (isHot ? 1.35 : 1) * p.depth;

        if (isHot) {
          ctx.fillStyle = "rgba(0, 82, 204, 0.14)";
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, r + 6, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = isHot ? p.node.color : "rgba(15, 23, 42, 0.55)";
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2);
        ctx.fill();

        if (isHot || p.node.radius > 5) {
          ctx.font = isHot ? "700 11px ui-monospace, monospace" : "500 10px ui-monospace, monospace";
          ctx.fillStyle = isHot ? "#0f172a" : "rgba(71, 85, 105, 0.85)";
          ctx.fillText(p.node.label, p.sx + r + 6, p.sy + 3.5);
        }
      }

      // Draw interactive query probe
      ctx.fillStyle = "rgba(0, 82, 204, 0.12)";
      ctx.beginPath();
      ctx.arc(probeSx, probeSy, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#0052cc";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(probeSx, probeSy, 9, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#0052cc";
      ctx.beginPath();
      ctx.arc(probeSx, probeSy, 4, 0, Math.PI * 2);
      ctx.fill();

      // Update React telemetry HUD every 8 frames to keep UI snappy
      if (frameCount % 8 === 0 && nearest.length > 0) {
        const top3: MatchItem[] = nearest.slice(0, 3).map((m) => ({
          label: m.node.label,
          cluster: m.node.cluster,
          score: Math.max(42, Math.min(99.4, Number(((1 - m.dist * 0.72) * 100).toFixed(1)))),
          color: m.node.color,
        }));
        const first = top3[0];
        if (first) {
          setTelemetry({
            topCluster: first.cluster,
            confidence: first.score,
            coords: [
              Number(probe.x.toFixed(2)),
              Number(probe.y.toFixed(2)),
              Number((Math.sin(probe.x * 3) * 0.4).toFixed(2)),
            ],
            matches: top3,
          });
        }
      }

      if (!reduceMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      ro?.disconnect();
    };
  }, []);

  const updateProbeFromPointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width, rect.height) * 0.44;
    if (scale <= 0) return;
    const nx = Math.max(-0.88, Math.min(0.88, (clientX - rect.left - rect.width / 2) / scale));
    const ny = Math.max(-0.82, Math.min(0.82, (clientY - rect.top - rect.height / 2) / scale));
    probeRef.current.tx = nx;
    probeRef.current.ty = ny;
    probeRef.current.active = true;
    setActivePreset("");
  };

  const triggerPulse = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    ripplesRef.current.push({
      x: clientX - rect.left,
      y: clientY - rect.top,
      r: 8,
      alpha: 0.75,
    });
  };

  return (
    <section
      aria-labelledby="vector-playground-title"
      className="w-full py-20 sm:py-24 px-4 sm:px-8 max-w-7xl mx-auto"
    >
      <Reveal className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b-2 border-slate-900">
        <div>
          <SectionLabel num="02B">INTERACTIVE LATENT SPACE</SectionLabel>
          <h2
            id="vector-playground-title"
            className="mt-4 font-display text-4xl sm:text-5xl font-bold uppercase tracking-tighter text-slate-900 leading-[0.95]"
          >
            VECTOR SPACE PLAYGROUND
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-3 max-w-2xl leading-relaxed">
            Move your cursor across the embedding field to probe real-time cosine similarity across our 4 core engineering clusters, or click any concept below.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {PRESET_QUERIES.map((q) => (
            <button
              key={q.label}
              type="button"
              onClick={() => {
                setActivePreset(q.label);
                probeRef.current.tx = q.tx;
                probeRef.current.ty = q.ty;
              }}
              className={`px-3.5 py-2 rounded-full font-mono text-[11px] font-bold uppercase tracking-wider border transition-all cursor-pointer ${
                activePreset === q.label
                  ? "bg-[#0052cc] text-white border-[#0052cc] shadow-sm"
                  : "bg-white text-slate-700 border-slate-300 hover:border-slate-900"
              }`}
            >
              {q.label}
            </button>
          ))}
        </div>
      </Reveal>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-stretch">
        {/* Interactive Canvas */}
        <div className="relative rounded-3xl border border-slate-200 bg-slate-50/70 overflow-hidden min-h-[380px] sm:min-h-[440px] shadow-xs">
          <div className="absolute top-4 left-4 z-10 inline-flex items-center gap-2 rounded-full bg-white/90 border border-slate-200 px-3 py-1.5 text-[10px] font-mono font-bold text-slate-700 backdrop-blur-sm">
            <Crosshair className="size-3.5 text-[#0052cc]" />
            <span>MOVE CURSOR TO PROBE • CLICK TO PULSE</span>
          </div>

          <canvas
            ref={canvasRef}
            onMouseMove={(e) => updateProbeFromPointer(e.clientX, e.clientY)}
            onClick={(e) => {
              updateProbeFromPointer(e.clientX, e.clientY);
              triggerPulse(e.clientX, e.clientY);
            }}
            onTouchMove={(e) => {
              const t = e.touches[0];
              if (t) updateProbeFromPointer(t.clientX, t.clientY);
            }}
            className="w-full h-full min-h-[380px] sm:min-h-[440px] block cursor-crosshair touch-none"
          />
        </div>

        {/* Live Telemetry HUD */}
        <aside className="rounded-3xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-6 shadow-xs">
          <div className="space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#0052cc]">
                <Activity className="size-3.5" />
                LIVE TELEMETRY
              </span>
              <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
            </div>

            <div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500 block">
                Active Cluster Match
              </span>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span className="font-display text-xl font-bold text-slate-900">
                  {telemetry.topCluster}
                </span>
                <span className="font-mono text-sm font-black text-[#0052cc]">
                  {telemetry.confidence}%
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-700">
              <div className="text-[10px] text-slate-500 mb-1 flex items-center gap-1.5">
                <Cpu className="size-3 text-[#0052cc]" />
                <span>QUERY VECTOR [X, Y, Z]</span>
              </div>
              <div className="font-bold text-slate-900">
                [{telemetry.coords[0]}, {telemetry.coords[1]}, {telemetry.coords[2]}]
              </div>
            </div>

            <div className="space-y-3">
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500 block">
                Top-3 Nearest Embeddings
              </span>
              {telemetry.matches.map((m) => (
                <div key={m.label} className="space-y-1">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="font-bold text-slate-900">{m.label}</span>
                    <span className="text-[#0052cc] font-bold">{m.score}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0052cc] transition-all duration-150"
                      style={{ width: `${m.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center gap-2 text-[11px] font-mono text-slate-500">
            <Sparkles className="size-3.5 text-[#0052cc] shrink-0" />
            <span>Cosine similarity engine running at 60fps in browser</span>
          </div>
        </aside>
      </div>
    </section>
  );
};
