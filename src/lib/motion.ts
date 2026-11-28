import { backOut, cubicIn, cubicOut } from 'svelte/easing';
import type { TransitionConfig } from 'svelte/transition';

/** Con «reducir movimiento» activado, las transiciones duran 0 (aparecen sin animación). */
export function motionDuration(ms: number): number {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms;
}

/**
 * Cartel que cae desde arriba y se queda balanceándose colgado de su borde superior
 * (ventanas del mapa).
 */
export function dropSign(_node: Element, { duration = 750 } = {}): TransitionConfig {
  return {
    duration: motionDuration(duration),
    css: (t, u) => {
      const fall = backOut(Math.min(1, t * 1.35));
      // Balanceo amortiguado: va perdiendo amplitud hasta quedarse recto.
      const swing = 9 * u * Math.cos(t * Math.PI * 3.5);
      return `transform-origin: 50% 0; transform: translateY(${(1 - fall) * -70}vh) rotate(${swing}deg); opacity: ${Math.min(1, t * 4)};`;
    },
  };
}

/** Se descuelga y cae hacia abajo al cerrarse. */
export function fallAway(_node: Element, { duration = 320 } = {}): TransitionConfig {
  return {
    duration: motionDuration(duration),
    easing: cubicIn,
    css: (_t, u) => `transform-origin: 0 0; transform: translateY(${u * 45}vh) rotate(${u * 7}deg); opacity: ${1 - u};`,
  };
}

/** Salto con rebote, como la tapa de un cofre al abrirse. */
export function chestPop(_node: Element, { duration = 520 } = {}): TransitionConfig {
  return {
    duration: motionDuration(duration),
    css: t => {
      const p = backOut(t);
      return `transform: translateY(${(1 - p) * 40}px) scale(${0.25 + 0.75 * p}) rotate(${(1 - p) * -8}deg); opacity: ${Math.min(1, t * 3)};`;
    },
  };
}

/** Nota que se despliega desde la chincheta, girando sobre su borde superior. */
export function unfoldNote(_node: Element, { duration = 600 } = {}): TransitionConfig {
  return {
    duration: motionDuration(duration),
    css: t => {
      const p = backOut(t);
      return `transform-origin: 50% 0; transform: perspective(1400px) rotateX(${(1 - p) * -75}deg) translateY(${(1 - p) * -30}px); opacity: ${Math.min(1, t * 2.5)};`;
    },
  };
}

/** Cierre de una nota: se pliega hacia arriba. */
export function foldNote(_node: Element, { duration = 260 } = {}): TransitionConfig {
  return {
    duration: motionDuration(duration),
    easing: cubicIn,
    css: (_t, u) => `transform-origin: 50% 0; transform: perspective(1400px) rotateX(${u * 70}deg); opacity: ${1 - u};`,
  };
}

/** Elementos de una lista que entran uno detrás de otro (`in:staggerIn={{ index: i }}`). */
export function staggerIn(_node: Element, { index = 0, step = 40, delay = 150, duration = 380 } = {}): TransitionConfig {
  return {
    delay: motionDuration(delay + Math.min(index, 12) * step),
    duration: motionDuration(duration),
    easing: cubicOut,
    css: (t, u) => `transform: translateX(${u * -18}px) scale(${0.96 + 0.04 * t}); opacity: ${t};`,
  };
}
