import { useEffect, useState } from "react";
import type { ModelEmotion } from "./Live2DModel";

/* ═══ Floating Particles ═══ */
interface Particle {
  id: number;
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
  emoji?: string;
}

function randomBetween(a: number, b: number) {
  return Math.random() * (b - a) + a;
}

export function FloatingParticles({ emotion }: { emotion: ModelEmotion }) {
  const [particles, setParticles] = useState<Particle[]>([]);

  useEffect(() => {
    if (emotion === "idle") {
      // Gentle sparkles
      setParticles(
        Array.from({ length: 6 }, (_, i) => ({
          id: i,
          x: randomBetween(10, 90),
          y: randomBetween(20, 80),
          size: randomBetween(3, 6),
          duration: randomBetween(3, 6),
          delay: randomBetween(0, 3),
        }))
      );
    } else if (emotion === "thinking") {
      // Searching dots
      setParticles(
        Array.from({ length: 8 }, (_, i) => ({
          id: i,
          x: randomBetween(15, 85),
          y: randomBetween(10, 50),
          size: randomBetween(4, 8),
          duration: randomBetween(1.5, 3),
          delay: randomBetween(0, 1.5),
          emoji: ["🔍", "📚", "💭", "✨"][i % 4],
        }))
      );
    } else if (emotion === "talking") {
      // Lively sparkles
      setParticles(
        Array.from({ length: 10 }, (_, i) => ({
          id: i,
          x: randomBetween(5, 95),
          y: randomBetween(15, 85),
          size: randomBetween(4, 7),
          duration: randomBetween(2, 4),
          delay: randomBetween(0, 2),
          emoji: ["✨", "💬", "📝", "⭐", "💡"][i % 5],
        }))
      );
    } else if (emotion === "done") {
      // Celebration
      setParticles(
        Array.from({ length: 12 }, (_, i) => ({
          id: i,
          x: randomBetween(10, 90),
          y: randomBetween(10, 70),
          size: randomBetween(5, 9),
          duration: randomBetween(1.5, 3),
          delay: randomBetween(0, 1),
          emoji: ["🎉", "✅", "🌟", "💖", "🎊", "✨"][i % 6],
        }))
      );
    } else if (emotion === "error") {
      setParticles(
        Array.from({ length: 4 }, (_, i) => ({
          id: i,
          x: randomBetween(20, 80),
          y: randomBetween(20, 60),
          size: randomBetween(5, 8),
          duration: randomBetween(1, 2),
          delay: randomBetween(0, 0.5),
          emoji: ["💦", "😅"][i % 2],
        }))
      );
    } else {
      setParticles([]);
    }
  }, [emotion]);

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-[5]">
      {particles.map((p) => (
        <div
          key={`${emotion}-${p.id}`}
          className="absolute animate-float-up"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            fontSize: p.emoji ? `${p.size * 2.5}px` : undefined,
            animationDuration: `${p.duration}s`,
            animationDelay: `${p.delay}s`,
          }}
        >
          {p.emoji || (
            <div
              className="rounded-full bg-indigo-300/40"
              style={{ width: p.size, height: p.size }}
            />
          )}
        </div>
      ))}
    </div>
  );
}

/* ═══ Glow Ring behind model ═══ */
export function GlowRing({ emotion }: { emotion: ModelEmotion }) {
  const colors: Record<ModelEmotion, string> = {
    idle: "from-indigo-200/20 to-purple-200/10",
    greeting: "from-blue-300/30 to-cyan-200/15",
    thinking: "from-amber-300/25 to-orange-200/10",
    talking: "from-indigo-400/30 to-violet-300/15",
    done: "from-emerald-300/30 to-teal-200/15",
    error: "from-red-300/25 to-pink-200/10",
  };

  const pulseClass = emotion === "idle" ? "animate-pulse-slow" : emotion === "thinking" ? "animate-pulse" : "animate-pulse-slow";

  return (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-[1]">
      <div
        className={`w-[320px] h-[320px] rounded-full bg-gradient-radial ${colors[emotion]} blur-3xl ${pulseClass} transition-all duration-1000`}
        style={{ marginTop: "15%" }}
      />
    </div>
  );
}

/* ═══ Emotion Indicator Emoji ═══ */
export function EmotionEmoji({ emotion }: { emotion: ModelEmotion }) {
  const emojis: Record<ModelEmotion, string> = {
    idle: "",
    greeting: "👋",
    thinking: "🤔",
    talking: "💬",
    done: "✅",
    error: "😰",
  };

  const emoji = emojis[emotion];
  if (!emoji) return null;

  return (
    <div className="absolute top-[22%] left-[15%] z-10 animate-bounce-gentle">
      <span className="text-2xl drop-shadow-lg">{emoji}</span>
    </div>
  );
}
