/**
 * DOC-032-shaped quotation API client (mocked first; swap points in README).
 *
 * All amounts are integer cents from the API. The frontend NEVER performs
 * arithmetic on amounts — values are rendered as returned.
 */
import type { Quote, QuotePreviewRequest, QuotePreviewResponse } from '../types';

const USE_MOCK = true; // swap to false when DOC-032 backend lands

export type ApprovalAction = 'approve' | 'reject';

export interface SubmitResult {
  ok: boolean;
  ruleOutdated?: boolean; // HTTP 409 { code: 'rule_outdated' }
  quote?: Quote;
  message?: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(path, init);
  if (resp.status === 409) {
    const body = await resp.json().catch(() => ({}));
    const err = new Error('rule_outdated') as Error & { ruleOutdated?: boolean; body?: unknown };
    err.ruleOutdated = body?.code === 'rule_outdated';
    err.body = body;
    throw err;
  }
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  return resp.json() as Promise<T>;
}

export interface QuoteApi {
  listQuotes(params: { status?: string; enterprise?: string; creator?: string; dateFrom?: string }): Promise<Quote[]>;
  getQuote(id: string): Promise<Quote>;
  preview(req: QuotePreviewRequest): Promise<QuotePreviewResponse>;
  submitForApproval(id: string, force?: boolean): Promise<SubmitResult>;
  approve(id: string): Promise<SubmitResult>;
  reject(id: string, reason: string): Promise<SubmitResult>;
  searchEnterprises(keyword: string): Promise<{ id: string; name: string }[]>;
  exportQuote(id: string, format: 'docx' | 'pdf'): Promise<void>;
}

// --- Mock implementation (S2-CRM and DOC-032 stubs) -------------------------

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const mockApi: QuoteApi = {
  async listQuotes(params) {
    const { allQuotes } = await import('../../mock/quotes');
    await delay(50);
    return allQuotes.filter((q) => {
      if (params.status && q.status !== params.status) return false;
      if (params.enterprise && !q.clientName.includes(params.enterprise)) return false;
      if (params.creator && !q.creator.includes(params.creator)) return false;
      if (params.dateFrom && q.createdAt.slice(0, 10) < params.dateFrom) return false;
      return true;
    });
  },

  async getQuote(id) {
    const { allQuotes } = await import('../../mock/quotes');
    const q = allQuotes.find((x) => x.id === id);
    if (!q) throw new Error('quote not found');
    return q;
  },

  async preview(req) {
    const { buildPreview } = await import('../../mock/quotes');
    await delay(30);
    return buildPreview(req);
  },

  async submitForApproval(id, force = false) {
    const { allQuotes } = await import('../../mock/quotes');
    const { RULE_VERSION } = await import('../../mock/quotes');
    await delay(40);
    const q = allQuotes.find((x) => x.id === id);
    if (!q) return { ok: false, message: 'quote not found' };
    // Stub: a quote whose snapshot predates the current rule version gets 409.
    if (!force && q.ruleVersion !== RULE_VERSION) {
      return { ok: false, ruleOutdated: true, message: 'rule_outdated' };
    }
    return { ok: true, quote: q };
  },

  async approve() {
    return { ok: true };
  },

  async reject(_id, reason) {
    if (!reason.trim()) return { ok: false, message: 'reason required' };
    return { ok: true };
  },

  async searchEnterprises(keyword) {
    const { enterprises } = await import('../../mock/quotes');
    await delay(30);
    return enterprises.filter((e) => e.name.includes(keyword));
  },

  async exportQuote(_id, format) {
    // Stub: real endpoint returns the generated file blob per DOC-032.
    await delay(80);
    void format;
  },
};

export const api: QuoteApi = USE_MOCK ? mockApi : (await import('./doc032-stub')).doc032Api;
