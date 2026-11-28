import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import AppShell from './AppShell';

export default function PropertyDetail() {
  const { id } = useParams();
  const [property, setProperty] = useState(null);
  const [leases, setLeases] = useState([]);
  const [error, setError] = useState('');
  const [showEdit, setShowEdit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', address: '', unit_name: '', monthly_rent: '', status: 'active' });
  useEffect(() => {
    async function load() {
      const [propertyRes, leaseRes] = await Promise.all([
        supabase.from('properties').select('*').eq('id', id).single(),
        supabase.from('leases').select('*, tenants(full_name,email,phone)').eq('property_id', id).order('created_at', { ascending: false }),
      ]);
      if (propertyRes.error) setError(propertyRes.error.message); else setProperty(propertyRes.data);
      if (leaseRes.error) setError(leaseRes.error.message);
      setLeases(leaseRes.data || []);
    }
    load();
  }, [id]);

  function openEdit() {
    setError('');
    setForm({
      name: property.name || '',
      address: property.address || '',
      unit_name: property.unit_name || '',
      monthly_rent: property.monthly_rent ?? '',
      status: property.status || 'active',
    });
    setShowEdit(true);
  }

  async function saveProperty(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const updates = {
      name: form.name.trim(),
      address: form.address.trim() || null,
      unit_name: form.unit_name.trim() || null,
      monthly_rent: form.monthly_rent === '' ? null : Number(form.monthly_rent),
      status: form.status,
    };
    const { data, error: saveError } = await supabase
      .from('properties')
      .update(updates)
      .eq('id', id)
      .select('*')
      .single();
    setSaving(false);
    if (saveError) {
      setError(saveError.message);
      return;
    }
    setProperty(data);
    setShowEdit(false);
  }

  const activeLeases = leases.filter((lease) => lease.status === 'active');
  return <AppShell title={property?.name || 'Property details'} description={property?.address || 'Rental property information.'} action={<div className="flex flex-wrap gap-2"><button type="button" onClick={openEdit} disabled={!property} className="shell-action border-0 cursor-pointer">Edit property</button><Link to="/leases" className="shell-action">＋ Manage leases</Link></div>}>
    {error && <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    {!property ? <div className="rounded-xl border bg-white p-10 text-center text-sm text-gray-500">Loading property…</div> : <>
      <div className="property-hero"><div><span className="property-type">RESIDENTIAL RENTAL</span><h2>{property.name}</h2><p>{property.address || 'Address not set'}</p></div><div className="hero-rent"><span>LISTED MONTHLY RENT</span><strong>₱{Number(property.monthly_rent || 0).toLocaleString()}</strong></div></div>
      <div className="mt-5 grid gap-4 sm:grid-cols-3"><div className="metric-card"><p className="metric-label">Lease records</p><p className="metric-value">{leases.length}</p></div><div className="metric-card"><p className="metric-label">Active tenancy</p><p className="metric-value">{activeLeases.length ? 'Occupied' : 'Vacant'}</p></div><div className="metric-card"><p className="metric-label">Current lease rent</p><p className="metric-value">₱{activeLeases.reduce((sum, lease) => sum + Number(lease.monthly_rent || 0), 0).toLocaleString()}</p></div></div>
      <div className="mt-7 overflow-hidden rounded-xl border border-[#e4e9e1] bg-white"><div className="border-b border-[#e9ede7] px-5 py-4"><p className="eyebrow !text-[#879287]">TENANCY HISTORY</p><h2 className="mt-1 font-bold">Leases for this property</h2></div><div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="table-head"><th className="px-5 py-3">Tenant</th><th className="px-5 py-3">Term</th><th className="px-5 py-3">Rent / month</th><th className="px-5 py-3">Status</th></tr></thead><tbody>{leases.length === 0 ? <tr><td colSpan="4" className="p-10 text-center"><p className="font-bold">No lease history</p><p className="mt-1 text-sm text-gray-500">Create a lease to start tracking this property.</p><Link to="/leases" className="mt-3 inline-block text-xs font-bold text-[#315c40]">Set up a lease →</Link></td></tr> : leases.map((lease) => <tr key={lease.id} className="table-row"><td className="px-5 py-4"><p className="font-bold">{lease.tenants?.full_name || 'Tenant not assigned'}</p><p className="mt-1 text-xs text-gray-500">{lease.tenants?.email || lease.tenants?.phone}</p></td><td className="px-5 py-4 text-xs">{lease.start_date || '—'} <span className="text-gray-400">to</span> {lease.end_date || 'Open ended'}</td><td className="px-5 py-4 text-sm font-bold">₱{Number(lease.monthly_rent || 0).toLocaleString()}</td><td className="px-5 py-4"><span className={`status-tag ${lease.status === 'active' ? 'good' : lease.status === 'pending' ? 'pending' : 'quiet'}`}>{lease.status}</span></td></tr>)}</tbody></table></div></div>
    </>}
    {showEdit && property && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#102319]/50 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-lg rounded-2xl border border-[#e7ebe3] bg-white p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-bold">Edit property</h2><button type="button" aria-label="Close" onClick={() => setShowEdit(false)} className="rounded-lg px-2 py-1 text-gray-400 hover:bg-gray-100">✕</button></div>
        <form onSubmit={saveProperty} className="space-y-4">
          <label className="form-field"><span>Property name</span><input required maxLength="120" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          <label className="form-field"><span>Address</span><textarea rows="2" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></label>
          <label className="form-field"><span>Unit name</span><input value={form.unit_name} onChange={(event) => setForm({ ...form, unit_name: event.target.value })} placeholder="Optional" /></label>
          <label className="form-field"><span>Monthly rent</span><input type="number" min="0" step="0.01" value={form.monthly_rent} onChange={(event) => setForm({ ...form, monthly_rent: event.target.value })} placeholder="Optional" /></label>
          <label className="form-field"><span>Status</span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
          <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setShowEdit(false)} className="modal-cancel">Cancel</button><button disabled={saving} className="modal-submit disabled:opacity-50">{saving ? 'Saving…' : 'Save changes'}</button></div>
        </form>
      </div>
    </div>}
  </AppShell>;
}
