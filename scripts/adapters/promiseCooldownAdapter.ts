import { fetchPromiseTenders } from '../connectors/promise.ts';
import type { SourceAdapterFn } from './types.ts';

export const promiseCooldownAdapter: SourceAdapterFn = async (entry, ctx) => {
  const res = await fetchPromiseTenders(ctx.nowIso);
  return {
    tenders: res.records,
    planned: [],
    awards: [],
    health: res.health,
    httpStatus: res.health.status === 'ok' ? 200 : 0,
    failureKind: res.health.status === 'ok' ? 'none' : 'tcp-timeout',
    diagnostic: res.health.errorMessage,
  };
};
