import { useEffect, useRef } from 'react';
import { audioEngine } from '../services/audioEngine';
import { usePlayerStore } from '../store/playerStore';

interface VisualizerProps {
  compact?: boolean;
}

export function Visualizer({ compact = false }: VisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isPlaying = usePlayerStore((s) => s.isPlaying);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const dataArray = new Uint8Array(64);

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(1, Math.floor(rect.width * dpr));
      const targetH = Math.max(1, Math.floor(rect.height * dpr));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.clearRect(0, 0, targetW, targetH);

      const analyser = audioEngine.getAnalyser();
      const barCount = compact ? 28 : 48;
      const gap = 3 * dpr;
      const barWidth = Math.max(2 * dpr, (targetW - gap * (barCount - 1)) / barCount);

      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(dataArray);
      } else {
        for (let i = 0; i < dataArray.length; i++) {
          dataArray[i] = Math.max(0, dataArray[i] * 0.85);
        }
      }

      for (let i = 0; i < barCount; i++) {
        const dataIdx = Math.min(dataArray.length - 1, Math.floor((i / barCount) * 44));
        const val = dataArray[dataIdx] / 255;
        const minH = 2.5 * dpr;
        const barH = Math.max(minH, val * (targetH - 4 * dpr));
        const x = i * (barWidth + gap);
        const y = targetH - barH;

        const grad = ctx.createLinearGradient(0, targetH, 0, y);
        grad.addColorStop(0, 'rgba(16, 185, 129, 0.35)');
        grad.addColorStop(0.6, 'rgba(52, 211, 153, 0.85)');
        grad.addColorStop(1, 'rgba(167, 243, 208, 0.95)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, Math.min(3 * dpr, barWidth / 2));
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, compact]);

  return (
    <div
      className={
        compact
          ? 'w-full h-12 px-4 md:px-6 py-1.5 border-t border-zinc-800/70 bg-[#0b0d12]/90'
          : 'w-full h-28 px-6 py-3 rounded-xl border border-zinc-800 bg-zinc-900/60'
      }
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}
