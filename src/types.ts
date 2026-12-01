/** Domain types. Amounts are integer CENTS from the API — never recomputed in the frontend. */

export type QuoteStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'sent'
  | 'expired'
  | 'voided';

export const QUOTE_STATUS_TABS: { key: QuoteStatus; label: string }[] = [
  { key: 'draft', label: '草稿' },
  { key: 'pending_approval', label: '待审批' },
  { key: 'approved', label: '已审批' },
  { key: 'sent', label: '已发出' },
  { key: 'expired', label: '已过期' },
  { key: 'voided', label: '已作废' },
];

export interface QuoteLine {
  serviceItemId: string;
  serviceName: string;
  category: string;
  quantity: number;
  unitPriceCents: number; // API cents
  lineTotalCents: number; // API cents
  unitPriceDisplay: string; // API-provided display string, rendered as-is
  lineTotalDisplay: string; // API-provided display string, rendered as-is
  discountRuleId?: string;
  discountRuleName?: string;
  discountAmountCents?: number; // API cents
}

export interface CalcTraceEntry {
  ruleId: string;
  ruleName: string;
  matchExpression: string;
  intermediateValue: string;
  contributionCents: number; // API cents
}

export interface Quote {
  id: string;
  quoteNo: string;
  clientName: string;
  enterpriseId?: string;
  intendedClientName?: string;
  membershipTier: string;
  contractMonths: number;
  status: QuoteStatus;
  validUntil: string;
  creator: string;
  createdAt: string;
  ruleVersion: string;
  lines: QuoteLine[];
  totalCents: number; // API cents
  totalDisplay: string; // API-provided display string for 价税合计, rendered as-is
  calcTrace: CalcTraceEntry[];
}

export interface QuotePreviewRequest {
  enterpriseId?: string;
  intendedClientName?: string;
  membershipTier: string;
  contractMonths: number;
  items: { serviceItemId: string; quantity: number }[];
}

export interface QuotePreviewResponse {
  ruleVersion: string;
  lines: QuoteLine[];
  totalCents: number; // API cents
  totalDisplay: string; // API-provided display string, rendered as-is
  calcTrace: CalcTraceEntry[];
}
