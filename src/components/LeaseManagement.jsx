import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import AppShell from './AppShell';

const emptyForm = { property_id: '', tenant_id: '', start_date: '', end_date: '', monthly_rent: '', advance_rent: '0', deposit_amount: '0', status: 'active' };
const emptyTenantForm = { full_name: '', email: '', phone: '', id_number: '', emergency_contact_name: '', emergency_contact_phone: '', address: '' };

export default function LeaseManagement() {
  const [leases, setLeases] = useState([]);
  const [properties, setProperties] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [editingTenant, setEditingTenant] = useState(null);
  const [tenantForm, setTenantForm] = useState(emptyTenantForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { loadData(); }, []);

  async function loadData() {
    setLoading(true);
    const [leaseRes, propertyRes, tenantRes] = await Promise.all([
      supabase.from('leases').select('*, properties(name,address), tenants(full_name,email,phone)').order('created_at', { ascending: false }),
      supabase.from('properties').select('id,name,address,monthly_rent').order('name'),
      supabase.from('tenants').select('id,full_name,email,phone,id_number,emergency_contact_name,emergency_contact_phone,address,property_id,status').order('full_name'),
    ]);
    const failed = [leaseRes, propertyRes, tenantRes].find((res) => res.error);
    if (failed) setError(failed.error.message);
    setLeases(leaseRes.data || []); setProperties(propertyRes.data || []); setTenants(tenantRes.data || []); setLoading(false);
  }
  async function saveLease(event) {
    event.preventDefault(); setSaving(true); setError('');
    const values = { property_id: form.property_id, tenant_id: form.tenant_id, start_date: form.start_date, end_date: form.end_date || null, monthly_rent: Number(form.monthly_rent), advance_rent: Number(form.advance_rent || 0), deposit_amount: Number(form.deposit_amount || 0), rent_due_day: Number(form.start_date.slice(8, 10)), status: form.status };
    const { data: pendingLease } = await supabase.from('leases').select('id').eq('property_id', form.property_id).eq('tenant_id', form.tenant_id).eq('status', 'pending').maybeSingle();
    const { error: saveError } = pendingLease ? await supabase.from('leases').update(values).eq('id', pendingLease.id) : await supabase.from('leases').insert(values);
    setSaving(false);
    if (saveError) { setError(saveError.message); return; }
    if (form.status === 'active') {
      const { error: tenantError } = await supabase.from('tenants').update({ status: 'active' }).eq('id', form.tenant_id);
      if (tenantError) { setError(tenantError.message); return; }
    }
    setForm(emptyForm); setShowForm(false); loadData();
  }
  async function setLeaseStatus(lease, status) {
    const { error: updateError } = await supabase.from('leases').update({ status }).eq('id', lease.id);
    if (updateError) setError(updateError.message); else loadData();
  }
  function openTenantEdit(tenant) {
    setError('');
    setTenantForm({
      full_name: tenant.full_name || '',
      email: tenant.email || '',
      phone: tenant.phone || '',
      id_number: tenant.id_number || '',
      emergency_contact_name: tenant.emergency_contact_name || '',
      emergency_contact_phone: tenant.emergency_contact_phone || '',
      address: tenant.address || '',
    });
    setEditingTenant(tenant);
  }
  async function saveTenant(event) {
    event.preventDefault();
    setSaving(true); setError('');
    const updates = Object.fromEntries(Object.entries(tenantForm).map(([key, value]) => [key, value.trim() || null]));
    const { error: updateError } = await supabase.from('tenants').update(updates).eq('id', editingTenant.id);
    setSaving(false);
    if (updateError) { setError(updateError.message); return; }
    setEditingTenant(null); setTenantForm(emptyTenantForm); loadData();
  }
  async function deleteTenant() {
    const tenantName = editingTenant?.full_name || 'this tenant';
    if (!window.confirm(`Delete ${tenantName}? The tenant profile will be removed, while lease, payment, and maintenance history will be kept without the tenant link.`)) return;
    setSaving(true); setError('');
    const { error: deleteError } = await supabase.rpc('delete_tenant_profile', { p_tenant_id: editingTenant.id });
    setSaving(false);
    if (deleteError) { setError(`Could not delete tenant. ${deleteError.message}`); return; }
    setEditingTenant(null); setTenantForm(emptyTenantForm); loadData();
  }
  const availableTenants = tenants.filter((tenant) => !form.property_id || tenant.property_id === form.property_id);
  const today = new Date().toISOString().slice(0, 10);
  const renewalDate = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
  const activeLeases = leases.filter((lease) => lease.status === 'active');
  const editingTenantLease = editingTenant && activeLeases.find((lease) => lease.tenant_id === editingTenant.id);
  const expiringLeases = activeLeases.filter((lease) => lease.end_date && lease.end_date >= today && lease.end_date <= renewalDate);

  return <AppShell title="Leases" description="Keep tenant agreements and key dates in view." action={<button onClick={() => { setForm(emptyForm); setShowForm(true); }}>＋ Add lease</button>}>
    {error && <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    <div className="grid gap-4 sm:grid-cols-3"><Metric label="Active leases" value={activeLeases.length} /><Metric label="Monthly rent" value={`₱${activeLeases.reduce((sum, lease) => sum + Number(lease.monthly_rent || 0), 0).toLocaleString()}`} /><Metric label="Renewals in 60 days" value={expiringLeases.length} /></div>
    {expiringLeases.length > 0 && <section className="mt-5 rounded-xl border border-[#e9dfc6] bg-[#fbf7eb] p-4"><p className="font-bold text-[#53482e]">Upcoming lease endings</p><div className="mt-2 flex flex-wrap gap-2">{expiringLeases.map((lease) => <span key={lease.id} className="rounded-full bg-white/70 px-3 py-1.5 text-xs text-[#756849]">{lease.tenants?.full_name} · {lease.end_date}</span>)}</div></section>}
    <div className="mt-7 overflow-hidden rounded-xl border border-[#e4e9e1] bg-white"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e9ede7] px-5 py-4"><div><h2 className="font-bold">Lease records</h2><p className="mt-1 text-xs text-gray-500">Tenant, property, and agreement details</p></div><span className="rounded-full bg-[#eff3eb] px-3 py-1 text-xs font-bold text-[#46634a]">{leases.length} records</span></div>
      <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="table-head">{['Tenant','Rental property','Lease term','Monthly rent','Deposit','Due day','Status','Actions'].map((head) => <th className="px-4 py-3" key={head}>{head}</th>)}</tr></thead><tbody>{loading ? <tr><td className="p-10 text-center text-sm text-gray-500" colSpan="8">Loading leases…</td></tr> : leases.length === 0 ? <tr><td className="p-10 text-center" colSpan="8"><p className="font-bold">No lease records yet</p><p className="mt-1 text-sm text-gray-500">Add a lease to start tracking a tenant’s rent and term.</p><button onClick={() => setShowForm(true)} className="mt-3 text-xs font-bold text-[#315c40]">＋ Add your first lease</button></td></tr> : leases.map((lease) => <tr className="table-row" key={lease.id}><td className="px-4 py-4"><div className="font-bold text-[#2c3b31]">{lease.tenants?.full_name || 'Tenant not assigned'}</div><div className="mt-1 text-[11px] text-gray-500">{lease.tenants?.email}</div></td><td className="px-4 py-4"><div className="font-medium">{lease.properties?.name || '—'}</div><div className="mt-1 max-w-48 truncate text-[11px] text-gray-500">{lease.properties?.address}</div></td><td className="whitespace-nowrap px-4 py-4 text-xs">{lease.start_date || '—'}<div className="mt-1 text-gray-500">to {lease.end_date || 'Open ended'}</div></td><td className="whitespace-nowrap px-4 py-4 font-bold">₱{Number(lease.monthly_rent || 0).toLocaleString()}</td><td className="whitespace-nowrap px-4 py-4 text-sm">₱{Number(lease.deposit_amount || 0).toLocaleString()}</td><td className="whitespace-nowrap px-4 py-4 text-xs">{lease.rent_due_day || 1}<span className="text-gray-500"> of month</span></td><td className="px-4 py-4"><span className={`status-tag ${lease.status === 'active' ? 'good' : lease.status === 'pending' ? 'pending' : 'quiet'}`}>{lease.status}</span></td><td className="whitespace-nowrap px-4 py-4"><div className="flex items-center gap-2">{lease.tenant_id && <button type="button" className="rounded-lg border border-[#dce6d8] bg-[#f5f8f2] px-3 py-2 text-xs font-bold text-[#315c40] hover:bg-[#eaf0e5]" onClick={() => openTenantEdit(tenants.find((tenant) => tenant.id === lease.tenant_id) || { id: lease.tenant_id, ...lease.tenants })}>Edit tenant profile</button>}</div></td></tr>)}</tbody></table></div></div>
    {showForm && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#102319]/50 p-4 backdrop-blur-[2px]"><div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"><div className="mb-5 flex items-center justify-between"><div><p className="eyebrow !text-[#879287]">NEW AGREEMENT</p><h2 className="mt-1 text-lg font-bold">Set up a lease</h2></div><button onClick={() => setShowForm(false)} className="rounded-lg px-2 py-1 text-gray-400 hover:bg-gray-100">✕</button></div><form onSubmit={saveLease} className="space-y-4">
      <FormField label="Rental property"><select required value={form.property_id} onChange={(e) => { const propertyId = e.target.value; const property = properties.find((item) => item.id === propertyId); setForm({ ...form, property_id: propertyId, tenant_id: '', monthly_rent: property?.monthly_rent ? String(property.monthly_rent) : form.monthly_rent }); }}><option value="">Choose a house</option>{properties.map((property) => <option key={property.id} value={property.id}>{property.name} · {property.address || 'Address not added'}</option>)}</select></FormField>
      <FormField label="Tenant"><select required value={form.tenant_id} onChange={(e) => setForm({ ...form, tenant_id: e.target.value })}><option value="">Choose a tenant</option>{availableTenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.full_name} · {tenant.status}</option>)}</select></FormField>
      <div className="grid gap-4 sm:grid-cols-2"><FormField label="Lease starts"><input required type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></FormField><FormField label="Lease ends (optional)"><input type="date" min={form.start_date} value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></FormField></div>
      <div className="grid gap-4 sm:grid-cols-2"><FormField label="Monthly rent"><div className="money-input"><span>₱</span><input required min="1" type="number" value={form.monthly_rent} onChange={(e) => setForm({ ...form, monthly_rent: e.target.value })} /></div></FormField><FormField label="Advance rent"><div className="money-input"><span>₱</span><input min="0" type="number" value={form.advance_rent} onChange={(e) => setForm({ ...form, advance_rent: e.target.value })} /></div></FormField><FormField label="Security deposit"><div className="money-input"><span>₱</span><input min="0" type="number" value={form.deposit_amount} onChange={(e) => setForm({ ...form, deposit_amount: e.target.value })} /></div></FormField><FormField label="Monthly due day (from lease start)"><input readOnly value={form.start_date ? Number(form.start_date.slice(8, 10)) : ''} placeholder="Choose lease start date" className="bg-gray-50" /></FormField></div>
      <FormField label="Lease status"><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="active">Active</option><option value="pending">Pending</option></select></FormField>
      <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setShowForm(false)} className="modal-cancel">Cancel</button><button disabled={saving} className="modal-submit disabled:opacity-50">{saving ? 'Saving…' : 'Save lease'}</button></div>
    </form></div></div>}
    {editingTenant && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#102319]/50 p-4 backdrop-blur-[2px]"><div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"><div className="mb-5 flex items-center justify-between"><div><p className="eyebrow !text-[#879287]">TENANT PROFILE</p><h2 className="mt-1 text-lg font-bold">Edit tenant information</h2></div><button type="button" onClick={() => setEditingTenant(null)} className="rounded-lg px-2 py-1 text-gray-400 hover:bg-gray-100">✕</button></div><form onSubmit={saveTenant} className="space-y-4">
      <FormField label="Full name"><input required value={tenantForm.full_name} onChange={(event) => setTenantForm({ ...tenantForm, full_name: event.target.value })} /></FormField>
      <FormField label="Email address"><input required type="email" value={tenantForm.email} onChange={(event) => setTenantForm({ ...tenantForm, email: event.target.value })} /></FormField>
      <div className="grid gap-4 sm:grid-cols-2"><FormField label="Phone number"><input value={tenantForm.phone} onChange={(event) => setTenantForm({ ...tenantForm, phone: event.target.value })} /></FormField><FormField label="ID number"><input value={tenantForm.id_number} onChange={(event) => setTenantForm({ ...tenantForm, id_number: event.target.value })} /></FormField></div>
      <div className="grid gap-4 sm:grid-cols-2"><FormField label="Emergency contact name"><input value={tenantForm.emergency_contact_name} onChange={(event) => setTenantForm({ ...tenantForm, emergency_contact_name: event.target.value })} /></FormField><FormField label="Emergency contact phone"><input value={tenantForm.emergency_contact_phone} onChange={(event) => setTenantForm({ ...tenantForm, emergency_contact_phone: event.target.value })} /></FormField></div>
      <FormField label="Address"><textarea rows="3" value={tenantForm.address} onChange={(event) => setTenantForm({ ...tenantForm, address: event.target.value })} /></FormField>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2"><div className="flex gap-2">{editingTenantLease && <button type="button" disabled={saving} onClick={() => setLeaseStatus(editingTenantLease, 'ended')} className="rounded-lg px-3 py-2 text-sm font-bold text-[#7c5146] hover:bg-[#f8efec] disabled:opacity-50">End lease</button>}<button type="button" disabled={saving} onClick={deleteTenant} className="rounded-lg px-3 py-2 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50">Delete tenant</button></div><div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingTenant(null)} className="modal-cancel">Cancel</button><button disabled={saving} className="modal-submit disabled:opacity-50">{saving ? 'Saving…' : 'Save tenant'}</button></div></div>
    </form></div></div>}
  </AppShell>;
}

function Metric({ label, value }) { return <div className="metric-card"><p className="metric-label">{label}</p><p className="metric-value">{value}</p></div>; }
function FormField({ label, children }) { return <label className="form-field"><span>{label}</span>{children}</label>; }
