/**
 * Quotation list page /doc/quotes.
 * Six status tabs, three filters, six columns. Amounts rendered verbatim from
 * the API (integer cents formatted by the API-provided display strings).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Tabs, Table, Input, DatePicker, Space } from 'tdesign-react';
import type { PrimaryTableCol } from 'tdesign-react';
import { QUOTE_STATUS_TABS, type Quote, type QuoteStatus } from '../types';
import { api } from '../api/client';

const { TabPanel } = Tabs;

/**
 * Amount display: ALWAYS the API-provided display string, rendered as-is.
 * The list column binds the API field directly — no frontend formatting,
 * no division, no recomputation of any kind.
 */
export function formatCentsDisplay(apiDisplay: string): string {
  return apiDisplay;
}

interface Filters {
  enterprise: string;
  creator: string;
  date: string;
}

export default function QuoteListPage({ isApprover = true }: { isApprover?: boolean }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<QuoteStatus>('draft');
  const [rows, setRows] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState<Filters>({ enterprise: '', creator: '', date: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // All three filters go to the API as query params (server-side filtering
      // per DOC-032); the mock mirrors the same contract.
      const data = await api.listQuotes({
        status: activeTab,
        ...(filters.enterprise ? { enterprise: filters.enterprise } : {}),
        ...(filters.creator ? { creator: filters.creator } : {}),
        ...(filters.date ? { dateFrom: filters.date } : {}),
      });
      setRows(data);
    } finally {
      setLoading(false);
    }
  }, [activeTab, filters.enterprise, filters.creator, filters.date]);

  useEffect(() => {
    void load();
  }, [load]);

  // Filtering happens server-side (API query params); rows render as returned.

  const columns: PrimaryTableCol<Quote>[] = [
    { colKey: 'quoteNo', title: '报价单号', width: 170 },
    { colKey: 'clientName', title: '客户名称' },
    {
      colKey: 'totalCents',
      title: '价税合计',
      cell: ({ row }: { row: Quote }) => formatCentsDisplay(row.totalDisplay),
    },
    { colKey: 'status', title: '状态' },
    { colKey: 'validUntil', title: '有效期', width: 120 },
    { colKey: 'creator', title: '创建人', width: 140 },
  ];

  return (
    <div data-testid="quote-list-page">
      <Tabs
        value={activeTab}
        onChange={(v) => setActiveTab(v as QuoteStatus)}
        data-testid="status-tabs"
      >
        {QUOTE_STATUS_TABS.map((t) => (
          <TabPanel key={t.key} value={t.key} label={`${t.label}`} />
        ))}
      </Tabs>

      <Space direction="vertical" style={{ width: '100%' }}>
        <Space>
          <Input
            placeholder="筛选会员企业"
            data-testid="filter-enterprise"
            onChange={(v) => setFilters((f) => ({ ...f, enterprise: String(v ?? '') }))}
          />
          <Input
            placeholder="筛选创建人"
            data-testid="filter-creator"
            onChange={(v) => setFilters((f) => ({ ...f, creator: String(v ?? '') }))}
          />
          <DatePicker
            placeholder="创建日期"
            data-testid="filter-date"
            onChange={(v) => setFilters((f) => ({ ...f, date: String(v ?? '') }))}
          />
        </Space>

        <Table
          rowKey="id"
          columns={columns}
          data={rows}
          loading={loading}
          data-testid="quote-table"
          onRowClick={({ row }: { row: unknown }) => navigate(`/doc/quotes/${(row as Quote).id}/edit`)}
        />
      </Space>
    </div>
  );
}
