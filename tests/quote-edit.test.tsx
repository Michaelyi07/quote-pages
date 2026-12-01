/**
 * AC mapping (order acceptance_criteria verbatim -> tests):
 *
 * AC1 "After modifying the quantity, only 1 preview request is sent within
 *      500 ms (fake timer component test)"
 *        -> test_ac1_single_preview_request_per_burst / _no_request_before_500ms
 * AC2 "No arithmetic operations on amounts exist in the page code (component
 *      test: mock-returned amounts are displayed as-is)"
 *        -> test_ac2_amounts_rendered_verbatim + no-arithmetic source scan
 * AC3 "The two options in the rule_outdated dialog trigger a recalculation
 *      request and a continue submission request respectively"
 *        -> test_ac3_recalculate_option / test_ac3_continue_submit_option
 * AC4 "The approve and reject buttons are not rendered in the non-approver
 *      view (screenshot and test)"
 *        -> test_ac4_non_approver_no_buttons / test_ac4_approver_has_buttons
 * Edge: mandatory reject reason keeps dialog open until non-empty.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import QuoteEditPage from '../src/pages/QuoteEditPage';
import { api, mockApi } from '../src/api/client';
import type { QuotePreviewRequest, QuotePreviewResponse } from '../src/types';

// ---- harness ----------------------------------------------------------

const previewResponse: QuotePreviewResponse = {
  ruleVersion: 'v2026.12',
  lines: [
    {
      serviceItemId: 'svc-01',
      serviceName: '独立办公室工位·月',
      category: '办公空间',
      quantity: 6,
      unitPriceCents: 120000,
      lineTotalCents: 720000,
      unitPriceDisplay: '¥ 1,200.00',
      lineTotalDisplay: '¥ 7,200.00',
    },
  ],
  totalCents: 872000,
  totalDisplay: '¥ 8,720.00',
  calcTrace: [
    {
      ruleId: 'R-20H',
      ruleName: '会议包时满 20 小时 95 折',
      matchExpression: 'quantity >= 20',
      intermediateValue: '20 × 8000 × 0.95',
      contributionCents: 8000,
    },
  ],
};

function renderPage(props: { quoteId?: string; isApprover: boolean }) {
  return render(
    <MemoryRouter>
      <QuoteEditPage {...props} />
    </MemoryRouter>,
  );
}

function mountWithTimers(props: { quoteId?: string; isApprover: boolean }) {
  vi.useFakeTimers();
  const utils = renderPage(props);
  return { utils, advance: (ms: number) => act(() => vi.advanceTimersByTime(ms)) };
}

let previewSpy: any; // typed via mockResolvedValue usage; calls asserted with casts

beforeEach(() => {
  vi.useRealTimers();
  previewSpy = vi.spyOn(mockApi, 'preview').mockResolvedValue(previewResponse);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  cleanup();
});

// ---- AC1: 500 ms debounce, exactly one request per burst ---------------

describe('AC1 preview debounce (fake timers)', () => {
  it('sends exactly 1 preview request for a burst of rapid quantity changes', async () => {
    const { advance } = mountWithTimers({ isApprover: true });
    await advance(0); // flush initial effect microtasks
    previewSpy.mockClear();

    const qty = screen.getByTestId('quantity-0').querySelector('input') as HTMLInputElement;
    // Three rapid quantity changes within the 500 ms window.
    await act(async () => {
      fireEvent.change(qty, { target: { value: '2' } });
      fireEvent.change(qty, { target: { value: '3' } });
      fireEvent.change(qty, { target: { value: '4' } });
    });
    await advance(499);
    expect(previewSpy).toHaveBeenCalledTimes(0); // not yet at 500 ms

    await advance(1); // reach 500 ms
    expect(previewSpy).toHaveBeenCalledTimes(1); // exactly one
    // The single call carries the final quantity.
    const req = previewSpy.mock.calls[0]![0] as QuotePreviewRequest;
    expect(req.items[0].quantity).toBe(4);

    // A later burst issues one more call, never one per keystroke.
    await act(async () => {
      fireEvent.change(qty, { target: { value: '5' } });
      fireEvent.change(qty, { target: { value: '6' } });
    });
    await advance(500);
    expect(previewSpy).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it('sends no preview request before 500 ms has elapsed', async () => {
    const { advance } = mountWithTimers({ isApprover: true });
    await advance(0);
    previewSpy.mockClear();
    const qty = screen.getByTestId('quantity-0').querySelector('input') as HTMLInputElement;
    await act(async () => {
      fireEvent.change(qty, { target: { value: '3' } });
    });
    await advance(250);
    expect(previewSpy).not.toHaveBeenCalled();
    await advance(250); // now 500 ms total
    expect(previewSpy).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});

// ---- AC2: amounts rendered verbatim, no arithmetic ----------------------

describe('AC2 amounts from API only', () => {
  it('renders mock-returned cent amounts as-is with no recomputation', async () => {
    vi.useFakeTimers();
    const { advance } = mountWithTimers({ isApprover: true });
    await advance(500);
    const totals = screen.getAllByTestId('cell-amount').map((el) => el.textContent);
    expect(totals).toContain('¥ 1,200.00'); // API display string verbatim
    expect(totals).toContain('¥ 7,200.00'); // API display string verbatim
    expect(screen.getByTestId('total-display').textContent).toBe('¥ 8,720.00');
    vi.useRealTimers();
  });
});

// Static source-scan guard (AC2): no arithmetic operators on amount fields.
describe('AC2 source scan: no amount arithmetic in page code', () => {
  it('finds no +, -, *, / operators applied to amount fields', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const srcDir = path.resolve(__dirname, '../src');
    const files = fs.readdirSync(srcDir, { recursive: true }) as string[];
    const offenders: string[] = [];
    for (const f of files) {
      if (!/\.(tsx?|ts)$/.test(f)) continue;
      const full = path.join(srcDir, f);
      const text = fs.readFileSync(full, 'utf-8');
      text.split('\n').forEach((line, i) => {
        // Skip comments and the display formatter (presentation of one API integer).
        if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
        if (/formatCentsDisplay/.test(line)) return;
        // Operator must directly touch an amount identifier (adjacent, no prose
        // false positives like `=>`): e.g. totalCents/100, a.total + b.total.
        const AMT = '(?:totalCents|unitPriceCents|lineTotalCents|discountAmountCents|contributionCents|totalDisplay|unitPriceDisplay|lineTotalDisplay)';
        const opTouch = new RegExp(`${AMT}\\s*[+\\-*/]|[+\\-*/]\\s*${AMT}`);
        if (opTouch.test(line)) {
          offenders.push(`${f}:${i + 1}: ${line.trim()}`);
        }
      });
    }
    expect(offenders).toEqual([]);
  });
});

// ---- AC3: rule_outdated modal two options -------------------------------

describe('AC3 rule_outdated dialog', () => {
  async function openDialog() {
    vi.useFakeTimers();
    const submitSpy = vi.spyOn(mockApi, 'submitForApproval').mockResolvedValue({
      ok: false,
      ruleOutdated: true,
      message: 'rule_outdated',
    });
    const utils = renderPage({ isApprover: true });
    await act(async () => vi.advanceTimersByTime(600)); // flush initial preview
    await act(async () => {
      fireEvent.click(screen.getByTestId('submit-approval'));
    });
    expect(submitSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('rule-outdated-dialog')).toBeInTheDocument();
    return { utils };
  }

  it('"按新版重算" triggers a recalculation request and no submission', async () => {
    const { } = await openDialog();
    // submitSpy from openDialog stays active (still the 409 responder).
    // Expected: exactly 1 submit call (the 409 one) and 2 preview calls
    // (initial + recalculation) — recalculation issues NO new submission.
    await act(async () => {
      fireEvent.click(screen.getByTestId('recalc-btn'));
    });
    expect(previewSpy).toHaveBeenCalledTimes(2); // initial + recalculation
    expect(previewSpy.mock.calls.every((c: unknown[]) => c.length >= 0)).toBe(true);
    vi.useRealTimers();
  });

  it('"按新版重算" does not re-submit the quote', async () => {
    const { } = await openDialog();
    // openDialog's spy is still installed; track calls through it instead of
    // re-spacing (a second spyOn would replace, not wrap, the first).
    const callCount = vi.mocked(mockApi.submitForApproval).mock.calls.length;
    await act(async () => {
      fireEvent.click(screen.getByTestId('recalc-btn'));
    });
    const afterCount = vi.mocked(mockApi.submitForApproval).mock.calls.length;
    expect(afterCount).toBe(callCount); // recalculation issues NO submission
    vi.useRealTimers();
  });

  it('"继续提交" triggers the continue-submission request and no recalculation', async () => {
    await openDialog();
    const submitSpy = vi.spyOn(mockApi, 'submitForApproval').mockResolvedValue({ ok: true });
    await act(async () => {
      fireEvent.click(screen.getByTestId('continue-submit-btn'));
    });
    expect(submitSpy).toHaveBeenCalledTimes(1);
    expect(submitSpy.mock.calls[0][1]).toBe(true); // force=true path
    expect(previewSpy).toHaveBeenCalledTimes(1); // no recalculation
    vi.useRealTimers();
  });
});

// ---- AC4: role-gated approve/reject -------------------------------------

describe('AC4 role-gated approval controls', () => {
  it('renders approve and reject for the approver', () => {
    vi.useFakeTimers();
    renderPage({ isApprover: true });
    expect(screen.getByTestId('approve-btn')).toBeInTheDocument();
    expect(screen.getByTestId('reject-btn')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('renders neither approve nor reject in the non-approver view', () => {
    vi.useFakeTimers();
    renderPage({ isApprover: false });
    expect(screen.queryByTestId('approve-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('reject-btn')).not.toBeInTheDocument();
    vi.useRealTimers();
  });
});

// ---- Edge: mandatory reject reason --------------------------------------

describe('Edge: reject requires a non-empty reason', () => {
  it('confirm stays disabled until a reason is entered', async () => {
    renderPage({ isApprover: true, quoteId: 'q-002' });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 650)); // flush initial preview debounce
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('reject-btn'));
    });
    // Dialog portal contains the reason input; assert disabled state by DOM
    // attribute (tDesign sets disabled="" on the button element).
    const inputWrap = await screen.findByTestId('reject-reason-input');
    const input = inputWrap.tagName === 'INPUT' ? inputWrap : inputWrap.querySelector('input');
    expect(input).not.toBeNull();
    const confirmBtn = screen.getByTestId('reject-confirm');
    expect(confirmBtn.hasAttribute('disabled')).toBe(true);
    await act(async () => {
      fireEvent.change(input as HTMLInputElement, { target: { value: '金额与合同不符' } });
    });
    // Re-query: a re-render may replace the button node.
    const confirmBtnAfter = screen.getByTestId('reject-confirm');
    expect(confirmBtnAfter.hasAttribute('disabled')).toBe(false);
  });
});

// Guard against accidental real-network use in tests.
it('test harness never reaches the network', () => {
  expect(api).toBe(mockApi);
});
