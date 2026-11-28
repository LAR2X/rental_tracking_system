import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import AppShell from './AppShell';

const newPayment = () => ({ lease_id: '', amount: '', payment_date: new Date().toISOString().slice(0, 10), payment_method: 'cash', late_fee: '0', receipt_url: '', notes: '' });

export default function PaymentCollection() {
  const [payments, setPayments] = useState([]);
  const [leases, setLeases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(newPayment);
  useEffect(() => { fetchData(); }, []);

  async function fetchData() {
    const [paymentRes, leaseRes] = await Promise.all([
      supabase.from('payments').select('*, leases(*, properties(name), tenants(full_name))').order('created_at', { ascending: false }),
      supabase.from('leases').select('*, properties(name), tenants(full_name)').order('created_at', { ascending: false }),
    ]);
    const failed = [paymentRes, leaseRes].find((res) => res.error);
    if (failed) setError(failed.error.message);
    setPayments(paymentRes.data || []); setLeases(leaseRes.data || []); setLoading(false);
  }
  function selectLease(leaseId) {
    const lease = leases.find((item) => item.id === leaseId);
    setForm((current) => ({ ...current, lease_id: leaseId, amount: lease?.monthly_rent ? String(lease.monthly_rent) : current.amount }));
  }
  async function savePayment(event) {
    event.preventDefault(); setSaving(true); setError('');
    const { data, error: saveError } = await supabase.rpc('record_rent_payment', {
      p_lease_id: form.lease_id, p_amount: Number(form.amount), p_payment_date: form.payment_date,
      p_payment_method: form.payment_method, p_late_fee: Number(form.late_fee),
      p_receipt_url: form.receipt_url || null, p_notes: form.notes || null,
    });
    setSaving(false);
    if (saveError || !data?.[0]?.success) { setError(saveError?.message || data?.[0]?.message || 'Could not save payment.'); return; }
    setShowForm(false); setForm(newPayment()); fetchData();
  }
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const totalCollected = payments.filter((payment) => payment.status === 'paid').reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const rentDue = leases.filter((lease) => lease.status === 'active').map((lease) => {
    const paid = payments.filter((payment) => payment.lease_id === lease.id && payment.status === 'paid' && payment.due_date?.startsWith(month)).reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
    const dueDate = new Date(now.getFullYear(), now.getMonth(), Number(lease.rent_due_day || 1));
    return { lease, dueDate, remaining: Math.max(0, Number(lease.monthly_rent || 0) - paid) };
  }).filter((item) => item.remaining > 0);
  const overdue = rentDue.filter((item) => now > item.dueDate).reduce((sum, item) => sum + item.remaining, 0);
  const dueSoon = rentDue.filter((item) => now <= item.dueDate && item.dueDate - now <= 7 * 86400000).reduce((sum, item) => sum + item.remaining, 0);

  return <AppShell title="Rent payments" description="Record collections and keep this month’s balances visible." action={<button onClick={() => { setForm(newPayment()); setShowForm(true); }}>＋ Record payment</button>}>
    {error && <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Collected" value={`₱${totalCollected.toLocaleString()}`} detail="All recorded payments" /><Metric label="Overdue rent" value={`₱${overdue.toLocaleString()}`} detail="Past this month’s due day" /><Metric label="Due within 7 days" value={`₱${dueSoon.toLocaleString()}`} detail="Upcoming rent balance" /><Metric label="Payment records" value={payments.length} detail="Across all rental homes" /></div>
    {rentDue.length > 0 && <section className="mt-6 overflow-hidden rounded-xl border border-[#e4e9e1] bg-white"><div className="border-b border-[#e9ede7] px-5 py-4"><p className="eyebrow !text-[#879287]">THIS MONTH</p><h2 className="mt-1 font-bold">Rent balances</h2></div><div className="divide-y divide-[#edf0eb]">{rentDue.map(({ lease, dueDate, remaining }) => <div key={lease.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"><div><p className="text-sm font-bold">{lease.tenants?.full_name || 'Tenant'} <span className="font-normal text-gray-400">·</span> {lease.properties?.name || 'Rental house'}</p><p className="mt-1 text-xs text-gray-500">Due {dueDate.toLocaleDateString()}</p></div><strong className={`text-sm ${now > dueDate ? 'text-[#a25446]' : 'text-[#8b7035]'}`}>₱{remaining.toLocaleString()} <span className="text-[10px] font-medium">{now > dueDate ? 'OVERDUE' : 'BALANCE'}</span></strong></div>)}</div></section>}
    <section className="mt-7 overflow-hidden rounded-xl border border-[#e4e9e1] bg-white"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e9ede7] px-5 py-4"><div><p className="eyebrow !text-[#879287]">COLLECTIONS</p><h2 className="mt-1 font-bold">Payment history</h2></div><span className="rounded-full bg-[#eff3eb] px-3 py-1 text-xs font-bold text-[#46634a]">{payments.length} records</span></div><div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="table-head">{['Tenant','Property','Amount','Due date','Paid date','Method','Status'].map((label) => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody>{loading ? <tr><td colSpan="7" className="p-10 text-center text-sm text-gray-500">Loading payments…</td></tr> : payments.length === 0 ? <tr><td colSpan="7" className="p-10 text-center"><p className="font-bold">No payments recorded</p><p className="mt-1 text-sm text-gray-500">Rent collections will appear here when you record a payment.</p></td></tr> : payments.map((payment) => <tr key={payment.id} className="table-row"><td className="whitespace-nowrap px-4 py-4 text-sm font-bold">{payment.leases?.tenants?.full_name || '—'}</td><td className="whitespace-nowrap px-4 py-4 text-sm">{payment.leases?.properties?.name || '—'}</td><td className="whitespace-nowrap px-4 py-4 text-sm font-bold">₱{Number(payment.amount || 0).toLocaleString()}</td><td className="whitespace-nowrap px-4 py-4 text-xs text-gray-500">{payment.due_date || '—'}</td><td className="whitespace-nowrap px-4 py-4 text-xs text-gray-500">{payment.payment_date || '—'}</td><td className="whitespace-nowrap px-4 py-4 text-xs capitalize text-gray-600">{String(payment.payment_method || '—').replace('_', ' ')}</td><td className="px-4 py-4"><span className={`status-tag ${payment.status === 'paid' ? 'good' : payment.status === 'overdue' ? 'pending' : 'quiet'}`}>{payment.status}</span></td></tr>)}</tbody></table></div></section>
    {showForm && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#102319]/50 p-4 backdrop-blur-[2px]"><div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"><div className="mb-5 flex items-center justify-between"><div><p className="eyebrow !text-[#879287]">NEW COLLECTION</p><h2 className="mt-1 text-lg font-bold">Record rent payment</h2></div><button onClick={() => setShowForm(false)} className="rounded-lg px-2 py-1 text-gray-400 hover:bg-gray-100">✕</button></div><form onSubmit={savePayment} className="space-y-4">
      <FormField label="Active lease"><select required value={form.lease_id} onChange={(e) => selectLease(e.target.value)}><option value="">Choose a tenant and property</option>{leases.filter((lease) => lease.status === 'active').map((lease) => <option key={lease.id} value={lease.id}>{lease.tenants?.full_name} · {lease.properties?.name}</option>)}</select></FormField>
      <div className="grid gap-4 sm:grid-cols-2"><FormField label="Amount received"><div className="money-input"><span>₱</span><input required min="0.01" step="0.01" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></div></FormField><FormField label="Late fee"><div className="money-input"><span>₱</span><input min="0" step="0.01" type="number" value={form.late_fee} onChange={(e) => setForm({ ...form, late_fee: e.target.value })} /></div></FormField></div>
      <div className="grid gap-4 sm:grid-cols-2"><FormField label="Payment date"><input required type="date" value={form.payment_date} onChange={(e) => setForm({ ...form, payment_date: e.target.value })} /></FormField><FormField label="Payment method"><select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="online">Online</option><option value="check">Check</option><option value="gcash">GCash</option><option value="paymaya">PayMaya</option></select></FormField></div>
      <FormField label="Receipt link (optional)"><input type="url" placeholder="https://…" value={form.receipt_url} onChange={(e) => setForm({ ...form, receipt_url: e.target.value })} /></FormField><FormField label="Notes (optional)"><textarea rows="2" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></FormField>
      <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setShowForm(false)} className="modal-cancel">Cancel</button><button disabled={saving} className="modal-submit disabled:opacity-50">{saving ? 'Saving…' : 'Save payment'}</button></div>
    </form></div></div>}
  </AppShell>;
}
function Metric({ label, value, detail }) { return <div className="metric-card"><p className="metric-label">{label}</p><p className="metric-value">{value}</p><p className="metric-detail">{detail}</p></div>; }
function FormField({ label, children }) { return <label className="form-field"><span>{label}</span>{children}</label>; }
