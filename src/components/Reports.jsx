import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import AppShell from './AppShell';

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const today = new Date();
const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

export default function Reports() {
  const [payments, setPayments] = useState([]);
  const [fromDate, setFromDate] = useState(localDateString(monthStart));
  const [toDate, setToDate] = useState(localDateString(today));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadPayments() {
      const { data, error: loadError } = await supabase
        .from('payments')
        .select('id, amount, due_date, payment_date, payment_method, status, late_fee, leases(tenants(full_name), properties(name))')
        .order('payment_date', { ascending: false });

      if (loadError) setError(loadError.message);
      setPayments(data || []);
      setLoading(false);
    }

    loadPayments();
  }, []);

  const reportPayments = useMemo(() => payments.filter((payment) => {
    if (!payment.payment_date) return false;
    return payment.payment_date >= fromDate && payment.payment_date <= toDate;
  }), [payments, fromDate, toDate]);

  const paidPayments = reportPayments.filter((payment) => payment.status === 'paid');
  const totalCollected = paidPayments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const totalLateFees = paidPayments.reduce((sum, payment) => sum + Number(payment.late_fee || 0), 0);

  return <AppShell
    title="Reports"
    description="Review rent payments for a date range and print a copy."
    action={<button type="button" onClick={() => window.print()} className="shell-action border-0">Print report</button>}
  >
    {error && <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">Could not load report: {error}</div>}

    <section className="report-controls mb-6 flex flex-wrap items-end gap-4 rounded-xl border border-[#e4e9e1] bg-white p-5">
      <label className="form-field">From<input type="date" value={fromDate} max={toDate} onChange={(event) => setFromDate(event.target.value)} /></label>
      <label className="form-field">To<input type="date" value={toDate} min={fromDate} onChange={(event) => setToDate(event.target.value)} /></label>
      <p className="text-xs text-gray-500">Use your browser’s print dialog to print or save as PDF.</p>
    </section>

    <div className="report-print-area">
      <div className="mb-5 hidden print:block">
        <h2 className="text-xl font-bold">Rent Collection Report</h2>
        <p className="mt-1 text-sm">{fromDate} to {toDate}</p>
      </div>

      <section className="mb-6 grid gap-4 sm:grid-cols-3">
        <ReportMetric label="Rent collected" value={`₱${totalCollected.toLocaleString()}`} />
        <ReportMetric label="Payments received" value={paidPayments.length} />
        <ReportMetric label="Late fees" value={`₱${totalLateFees.toLocaleString()}`} />
      </section>

      <section className="overflow-hidden rounded-xl border border-[#e4e9e1] bg-white">
        <div className="border-b border-[#e9ede7] px-5 py-4">
          <p className="eyebrow !text-[#879287]">PAYMENT RECORDS</p>
          <h2 className="mt-1 font-bold">{fromDate} to {toDate}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead><tr className="table-head">{['Paid date', 'Tenant', 'Property', 'Amount', 'Late fee', 'Method', 'Status'].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}</tr></thead>
            <tbody>
              {loading ? <tr><td colSpan="7" className="p-10 text-center text-sm text-gray-500">Loading report…</td></tr>
                : reportPayments.length === 0 ? <tr><td colSpan="7" className="p-10 text-center text-sm text-gray-500">No payments in this date range.</td></tr>
                  : reportPayments.map((payment) => <tr key={payment.id} className="table-row">
                    <td className="whitespace-nowrap px-4 py-4 text-sm">{payment.payment_date}</td>
                    <td className="px-4 py-4 text-sm">{payment.leases?.tenants?.full_name || '—'}</td>
                    <td className="px-4 py-4 text-sm">{payment.leases?.properties?.name || '—'}</td>
                    <td className="whitespace-nowrap px-4 py-4 text-sm font-bold">₱{Number(payment.amount || 0).toLocaleString()}</td>
                    <td className="whitespace-nowrap px-4 py-4 text-sm">₱{Number(payment.late_fee || 0).toLocaleString()}</td>
                    <td className="px-4 py-4 text-sm capitalize">{String(payment.payment_method || '—').replace('_', ' ')}</td>
                    <td className="px-4 py-4 text-sm capitalize">{payment.status || '—'}</td>
                  </tr>)}
            </tbody>
          </table>
        </div>
      </section>
      <p className="mt-3 text-right text-xs text-gray-500">{reportPayments.length} payment record(s)</p>
    </div>
  </AppShell>;
}

function ReportMetric({ label, value }) {
  return <div className="metric-card"><p className="metric-label">{label}</p><p className="metric-value">{value}</p></div>;
}
