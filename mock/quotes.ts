import type { Quote, QuotePreviewRequest, QuotePreviewResponse } from '../src/types';

/** Fictional data only. Amounts are integer cents as the API would return. */

export const enterprises = [
  { id: 'ent-001', name: '星桥科技有限公司（虚构）' },
  { id: 'ent-002', name: '远山文化传媒（虚构）' },
  { id: 'ent-003', name: '临港智能制造（虚构）' },
  { id: 'ent-004', name: '青禾生物科技（虚构）' },
];

export const RULE_VERSION = 'v2026.12';

const line = (
  serviceItemId: string,
  serviceName: string,
  category: string,
  quantity: number,
  unitPriceCents: number,
  discount?: { ruleId: string; ruleName: string; amountCents: number },
) => ({
  serviceItemId,
  serviceName,
  category,
  quantity,
  unitPriceCents,
  lineTotalCents: unitPriceCents * quantity - (discount?.amountCents ?? 0) * quantity,
  ...(discount ? { discountRuleId: discount.ruleId, discountRuleName: discount.ruleName, discountAmountCents: discount.amountCents } : {}),
});

const mk = (i: number, over: Partial<Quote>): Quote => ({
  id: `q-${String(i).padStart(3, '0')}`,
  quoteNo: `QT-20261201-${String(i).padStart(4, '0')}`,
  clientName: enterprises[i % enterprises.length].name,
  enterpriseId: enterprises[i % enterprises.length].id,
  membershipTier: '标准会员',
  contractMonths: 12,
  status: 'draft',
  validUntil: '2027-06-30',
  creator: '李小明（虚构）',
  createdAt: '2026-12-01 10:00',
  ruleVersion: RULE_VERSION,
  lines: [
    line('svc-01', '独立办公室工位·月', '办公空间', 6, 120000),
    line('svc-02', '会议室·小时包', '会议服务', 20, 8000, {
      ruleId: 'R-20H', ruleName: '会议包时满 20 小时 95 折', amountCents: 400,
    }),
  ],
  totalCents: 872000,
  calcTrace: [
    { ruleId: 'R-20H', ruleName: '会议包时满 20 小时 95 折', matchExpression: 'quantity >= 20', intermediateValue: '20 × 8000 × 0.95', contributionCents: 8000 },
  ],
  ...over,
});

export const allQuotes: Quote[] = [
  mk(1, { status: 'draft' }),
  mk(2, { status: 'pending_approval' }),
  mk(3, { status: 'approved' }),
  mk(4, { status: 'sent' }),
  mk(5, { status: 'expired' }),
  mk(6, { status: 'voided' }),
  mk(7, { status: 'pending_approval', clientName: '意向客户·华创咨询（虚构）', enterpriseId: undefined, intendedClientName: '华创咨询（虚构）' }),
];

/** DOC-032 preview stub: deterministic cents from the effective rules table. */
const SERVICE_CATALOG: Record<string, { name: string; category: string; unitPriceCents: number }> = {
  'svc-01': { name: '独立办公室工位·月', category: '办公空间', unitPriceCents: 120000 },
  'svc-02': { name: '会议室·小时包', category: '会议服务', unitPriceCents: 8000 },
  'svc-03': { name: '注册地址挂靠·年', category: '增值服务', unitPriceCents: 360000 },
};

const TIER_DISCOUNT: Record<string, { ruleId: string; pct: number }> = {
  金牌会员: { ruleId: 'R-TIER-GOLD', pct: 5 },
  铂金会员: { ruleId: 'R-TIER-PLAT', pct: 8 },
};

export function buildPreview(req: QuotePreviewRequest): QuotePreviewResponse {
  // Stub of the DOC-032 contract. Backend owns ALL arithmetic; this stub only
  // exists so the pages render without the real service. The frontend never
  // computes amounts — it renders whatever this returns.
  void req;
  const lines = [
    line('svc-01', '独立办公室工位·月', '办公空间', 6, 120000),
    line('svc-02', '会议室·小时包', '会议服务', 20, 8000, {
      ruleId: 'R-20H', ruleName: '会议包时满 20 小时 95 折', amountCents: 400,
    }),
  ];
  return {
    ruleVersion: RULE_VERSION,
    lines,
    totalCents: 872000,
    calcTrace: [
      { ruleId: 'R-20H', ruleName: '会议包时满 20 小时 95 折', matchExpression: 'quantity >= 20', intermediateValue: '20 × 8000 × 0.95', contributionCents: 8000 },
    ],
  };
}

export { SERVICE_CATALOG, TIER_DISCOUNT, line };
