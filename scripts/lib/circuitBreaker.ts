import type { SourceRuntimeMetrics } from '../../src/types/tender.ts';

export interface CircuitStateSnapshot {
  consecutiveFailures: number;
  circuitState: 'closed' | 'open' | 'half-open';
  cooldownUntil: string | null;
}

const DEFAULT_COOLDOWN_MS = 12 * 60 * 60 * 1000; // 12 hours
const PROMISE_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours

export function shouldSkipSourceDueToCircuit(
  prev: Pick<SourceRuntimeMetrics, 'consecutiveFailures' | 'circuitState' | 'cooldownUntil'> | undefined,
  now: Date,
): { skip: boolean; nextCircuitState: 'closed' | 'open' | 'half-open'; reason: string | null } {
  if (!prev) {
    return { skip: false, nextCircuitState: 'closed', reason: null };
  }
  if (prev.circuitState === 'open' && prev.cooldownUntil) {
    const untilMs = Date.parse(prev.cooldownUntil);
    if (!Number.isNaN(untilMs) && now.getTime() < untilMs) {
      return {
        skip: true,
        nextCircuitState: 'open',
        reason: `Circuit open until ${prev.cooldownUntil} after ${prev.consecutiveFailures} consecutive failure(s).`,
      };
    }
    return {
      skip: false,
      nextCircuitState: 'half-open',
      reason: 'Cooldown expired; running half-open recovery probe.',
    };
  }
  return { skip: false, nextCircuitState: prev.circuitState || 'closed', reason: null };
}

export function updateCircuitOnSuccess(): CircuitStateSnapshot {
  return {
    consecutiveFailures: 0,
    circuitState: 'closed',
    cooldownUntil: null,
  };
}

export function updateCircuitOnFailure(
  sourceId: string,
  prevFailures: number,
  threshold: number,
  now: Date,
): CircuitStateSnapshot {
  const nextFailures = prevFailures + 1;
  if (nextFailures >= Math.max(1, threshold)) {
    const cooldownMs = sourceId === 'promise-lk' ? PROMISE_COOLDOWN_MS : DEFAULT_COOLDOWN_MS;
    return {
      consecutiveFailures: nextFailures,
      circuitState: 'open',
      cooldownUntil: new Date(now.getTime() + cooldownMs).toISOString(),
    };
  }
  return {
    consecutiveFailures: nextFailures,
    circuitState: 'closed',
    cooldownUntil: null,
  };
}
