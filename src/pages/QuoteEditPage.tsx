/**
 * Quotation edit page: /doc/quotes/new and /doc/quotes/:id/edit.
 *
 * Every change debounces 500 ms into the preview API (single request per
 * burst, verified by fake-timer tests). The right panel shows line items,
 * totals and an expandable Pricing Basis (calc_trace). The frontend performs
 * NO arithmetic on amounts — all figures are API-returned integers rendered
 * as-is.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Button, Input, InputNumber, Select, Form, Table, Collapse, Popup, Dialog, Space, MessagePlugin,
} from 'tdesign-react';
import { api } from '../api/client';
import type { Quote, QuoteLine, QuotePreviewRequest, QuotePreviewResponse, CalcTraceEntry } from '../types';

const { FormItem } = Form;
const { Panel: CollapsePanel } = Collapse;

export const PREVIEW_DEBOUNCE_MS = 500;

const SERVICE_OPTIONS = [
  { value: 'svc-01', label: '独立办公室工位·月（办公空间）' },
  { value: 'svc-02', label: '会议室·小时包（会议服务）' },
  { value: 'svc-03', label: '注册地址挂靠·年（增值服务）' },
];

const TIER_OPTIONS = ['标准会员', '金牌会员', '铂金会员'].map((t) => ({ value: t, label: t }));

export interface EditPageProps {
  quoteId?: string;
  isApprover: boolean;
}

export default function QuoteEditPage({ quoteId, isApprover }: EditPageProps) {
  const [enterpriseQuery, setEnterpriseQuery] = useState('');
  const [enterpriseOptions, setEnterpriseOptions] = useState<{ value: string; label: string }[]>([]);
  const [intendedName, setIntendedName] = useState('');
  const [membershipTier, setMembershipTier] = useState('标准会员');
  const [contractMonths, setContractMonths] = useState(12);
  const [items, setItems] = useState<{ serviceItemId: string; quantity: number }[]>([
    { serviceItemId: 'svc-01', quantity: 1 },
  ]);
  const [preview, setPreview] = useState<QuotePreviewResponse | null>(null);
  const [calcTrace, setCalcTrace] = useState<CalcTraceEntry[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [ruleDialogVisible, setRuleDialogVisible] = useState(false);
  const [rejectDialogVisible, setRejectDialogVisible] = useState(false);

  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqRef = useRef(0);
  const [draftQuote, setDraftQuote] = useState<Quote | null>(null);

  // Load existing quote for the edit route.
  useEffect(() => {
    if (!quoteId) return;
    void api.getQuote(quoteId).then((q) => {
      setDraftQuote(q);
      setMembershipTier(q.membershipTier);
      setContractMonths(q.contractMonths);
      setItems(q.lines.map((l) => ({ serviceItemId: l.serviceItemId, quantity: l.quantity })));
    });
  }, [quoteId]);

  // Enterprise search against the S2-CRM mock.
  useEffect(() => {
    if (!enterpriseQuery) {
      setEnterpriseOptions([]);
      return;
    }
    void api.searchEnterprises(enterpriseQuery).then((list) => {
      setEnterpriseOptions(list.map((e) => ({ value: e.id, label: e.name })));
    });
  }, [enterpriseQuery]);

  const requestPreview = useCallback(async () => {
    const seq = ++seqRef.current;
    const req: QuotePreviewRequest = {
      membershipTier,
      contractMonths,
      items,
      ...(enterpriseQuery ? {} : intendedName ? { intendedClientName: intendedName } : {}),
    };
    const resp = await api.preview(req);
    if (seq !== seqRef.current) return; // stale response, drop it
    setPreview(resp);
    setCalcTrace(resp.calcTrace);
  }, [membershipTier, contractMonths, items, enterpriseQuery, intendedName]);

  /** Every form change funnels here: debounce 500 ms, then ONE preview call. */
  const schedulePreview = useCallback(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      void requestPreview();
    }, PREVIEW_DEBOUNCE_MS);
  }, [requestPreview]);

  useEffect(() => {
    schedulePreview();
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, membershipTier, contractMonths, intendedName]);

  const lineColumns = [
    { colKey: 'serviceName', title: '服务项' },
    { colKey: 'quantity', title: '数量', width: 80 },
    { colKey: 'unitPriceCents', title: '单价（分）', cell: ({ row }: { row: QuoteLine }) => <span data-testid="cell-amount">{row.unitPriceCents}</span> },
    { colKey: 'lineTotalCents', title: '行小计（分）', cell: ({ row }: { row: QuoteLine }) => <span data-testid="cell-amount">{row.lineTotalCents}</span> },
  ];

  const doSubmit = async (force: boolean) => {
    setSubmitting(true);
    try {
      const result = await api.submitForApproval(quoteId ?? draftQuote?.id ?? 'q-new', force);
      if (result.ruleOutdated) {
        setRuleDialogVisible(true);
        return;
      }
      if (result.ok) MessagePlugin.success('已提交审批');
    } finally {
      setSubmitting(false);
    }
  };

  const onRecalculate = () => {
    setRuleDialogVisible(false);
    void requestPreview(); // 按新版重算：re-issue preview request
  };

  const onContinueSubmit = () => {
    setRuleDialogVisible(false);
    void doSubmit(true); // 继续提交：submit with force
  };

  return (
    <div data-testid="quote-edit-page">
      <Form layout="inline">
        <FormItem label="会员企业">
          <Select
            filterable
            options={enterpriseOptions}
            onSearch={(kw) => setEnterpriseQuery(String(kw ?? ''))}
            placeholder="搜索 S2-CRM 企业"
            clearable
          />
        </FormItem>
        <FormItem label="意向客户名称">
          <Input
            data-testid="intended-name"
            value={intendedName}
            onChange={(v) => setIntendedName(String(v ?? ''))}
          />
        </FormItem>
        <FormItem label="会员等级">
          <div data-testid="membership-tier">
            <Select
              options={TIER_OPTIONS}
              value={membershipTier}
              onChange={(v) => setMembershipTier(String(v))}
            />
          </div>
        </FormItem>
        <FormItem label="签约月数">
          <div data-testid="contract-months">
            <InputNumber
              value={contractMonths}
              min={1}
              onChange={(v) => setContractMonths(Number(v))}
            />
          </div>
        </FormItem>
      </Form>

      <Space direction="vertical" style={{ width: '100%' }}>
        {items.map((it, idx) => (
          <Space key={idx}>
            <div data-testid={`service-item-${idx}`}>
            <Select
              options={SERVICE_OPTIONS}
              value={it.serviceItemId}
              onChange={(v) => {
                setItems((arr) => arr.map((x, i) => (i === idx ? { ...x, serviceItemId: String(v) } : x)));
              }}
              style={{ width: 280 }}
            />
            <div data-testid={`quantity-${idx}`}>
              <InputNumber
                min={1}
                value={it.quantity}
                onChange={(v) => {
                  setItems((arr) => arr.map((x, i) => (i === idx ? { ...x, quantity: Number(v) } : x)));
                }}
              />
            </div>
            </div>
            <Button
              variant="outline"
              onClick={() => setItems((arr) => arr.filter((_, i) => i !== idx))}
            >
              移除
            </Button>
          </Space>
        ))}
        <Button
          variant="dashed"
          data-testid="add-item"
          onClick={() => setItems((arr) => [...arr, { serviceItemId: 'svc-01', quantity: 1 }])}
        >
          添加服务项
        </Button>

        <div data-testid="preview-panel">
          <Table rowKey="serviceItemId" columns={lineColumns} data={preview?.lines ?? []} />
          <div data-testid="total-amount">
            价税合计（分）：{preview ? <span>{preview.totalCents}</span> : '—'}
          </div>
          <Collapse>
            <CollapsePanel value="calc-trace" header="计价依据">
              <Table
                rowKey="ruleId"
                data-testid="calc-trace-table"
                columns={[
                  { colKey: 'ruleName', title: '命中规则' },
                  { colKey: 'matchExpression', title: '匹配条件' },
                  { colKey: 'intermediateValue', title: '中间值' },
                  { colKey: 'contributionCents', title: '贡献（分）' },
                ]}
                data={calcTrace}
              />
            </CollapsePanel>
          </Collapse>
        </div>

        <Space>
          <Button data-testid="submit-approval" loading={submitting} onClick={() => void doSubmit(false)}>
            提交审批
          </Button>
          <Button
            data-testid="export-docx"
            variant="outline"
            onClick={() => void api.exportQuote(quoteId ?? '', 'docx')}
          >
            导出 DOCX
          </Button>
          <Button
            data-testid="export-pdf"
            variant="outline"
            onClick={() => void api.exportQuote(quoteId ?? '', 'pdf')}
          >
            导出 PDF
          </Button>
        </Space>

        {/* Approver-only controls. Non-approver view renders neither button. */}
        {isApprover ? (
          <Space data-testid="approver-controls">
            <Button data-testid="approve-btn" onClick={() => void api.approve(quoteId ?? '')}>
              通过
            </Button>
            <Button
              data-testid="reject-btn"
              theme="danger"
              onClick={() => setRejectDialogVisible(true)}
            >
              驳回
            </Button>
          </Space>
        ) : null}
      </Space>

      {/* 409 rule_outdated modal: two explicit options. */}
      <Dialog
        visible={ruleDialogVisible}
        header="计价规则已更新"
        data-testid="rule-outdated-dialog"
        footer={
          <Space>
            <Button data-testid="recalc-btn" onClick={onRecalculate}>
              按新版重算
            </Button>
            <Button data-testid="continue-submit-btn" theme="primary" onClick={onContinueSubmit}>
              继续提交
            </Button>
          </Space>
        }
      >
        <Popup content="服务端返回 409 rule_outdated：当前生效规则版本已更新。" trigger="hover">
          <span>报价单基于旧版规则，请选择处理方式。</span>
        </Popup>
      </Dialog>

      {/* Mandatory reject reason; empty reason keeps confirm disabled. */}
      <Dialog
        visible={rejectDialogVisible}
        header="驳回原因"
        data-testid="reject-dialog"
        onClose={() => setRejectDialogVisible(false)}
        footer={null}
      >
        <RejectReasonDialog quoteId={quoteId ?? draftQuote?.id ?? ''} />
      </Dialog>
    </div>
  );
}

/** Mandatory reject reason; empty reason keeps the dialog open (AC edge). */
function RejectReasonDialog({ quoteId }: { quoteId: string }) {
  const [reason, setReason] = useState('');
  return (
    <div data-testid="reject-reason">
      <Input data-testid="reject-reason-input" value={reason} onChange={(v) => setReason(String(v ?? ''))} />
      <Button
        data-testid="reject-confirm"
        disabled={!reason.trim()}
        onClick={() => void api.reject(quoteId, reason)}
      >
        提交驳回
      </Button>
    </div>
  );
}
