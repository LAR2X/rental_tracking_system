import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import AppShell from './AppShell';
import QRGenerator from './QRGenerator';

export default function Dashboard() {
  const [properties, setProperties] = useState([]);
  const [leases, setLeases] = useState([]);
  const [form, setForm] = useState({ name: '', address: '', monthly_rent: '' });
  const [showForm, setShowForm] = useState(false);
  const [registrationUrl, setRegistrationUrl] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => { load(); }, []);
  async function load() {
    const [propertyRes, leaseRes] = await Promise.all([
      supabase.from('properties').select('*').order('created_at', { ascending: false }),
      supabase.from('leases').select('id,status,monthly_rent,end_date,tenants(full_name),properties(name)').order('created_at', { ascending: false }),
    ]);
    const failed = [propertyRes, leaseRes].find((res) => res.error);
    if (failed) setError(failed.error.message);
    setProperties(propertyRes.data || []);
    setLeases(leaseRes.data || []);
    setLoading(false);
  }
  async function addProperty(event) {
    event.preventDefault(); setError('');
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setError('Your session expired. Please sign in again.'); return; }
    const { error: saveError } = await supabase.from('properties').insert({ ...form, monthly_rent: Number(form.monthly_rent), user_id: user.id, status: 'active' });
    if (saveError) { setError(saveError.message); return; }
    setForm({ name: '', address: '', monthly_rent: '' }); setShowForm(false); load();
  }
  async function createRegistrationLink(propertyId) {
    setError('');
    const token = crypto.randomUUID();
    const { error: tokenError } = await supabase.from('registration_tokens').insert({ property_id: propertyId, token, expires_at: new Date(Date.now() + 7 * 86400000).toISOString(), max_uses: 1 });
    if (tokenError) { setError(tokenError.message); return; }
    setRegistrationUrl(`${window.location.origin}/register/${token}`);
  }
  const active = leases.filter((lease) => lease.status === 'active');
  const monthlyRent = active.reduce((sum, lease) => sum + Number(lease.monthly_rent || 0), 0);
  const today = new Date().toISOString().slice(0, 10);
  const renewalDate = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
  const upcoming = active.filter((lease) => lease.end_date && lease.end_date >= today && lease.end_date <= renewalDate);

  return <AppShell title="Overview" description="A clear view of your rental portfolio." action={<button onClick={() => setShowForm(true)}>＋ Add property</button>}>
    {error && <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Metric label="Total properties" value={properties.length} detail="In your portfolio" icon="⌂" />
      <Metric label="Active leases" value={active.length} detail="Current tenants" icon="▤" />
      <Metric label="Monthly rent" value={`₱${monthlyRent.toLocaleString()}`} detail="Across active leases" icon="₱" />
      <Metric label="Renewals ahead" value={upcoming.length} detail="Within the next 60 days" icon="↗" />
    </div>
    {upcoming.length > 0 && <section className="mt-6 rounded-xl border border-[#e9dfc6] bg-[#fbf7eb] p-5"><div className="flex items-start gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#efe6ce] text-[#806b3f]">⌁</span><div><h2 className="font-bold text-[#53482e]">Lease renewals coming up</h2><p className="mt-1 text-sm text-[#756849]">{upcoming.map((lease) => `${lease.tenants?.full_name || 'Tenant'} · ${lease.properties?.name || 'Property'} · ${lease.end_date}`).join('  /  ')}</p></div></div></section>}
    <div className="mt-8 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
      <section><div className="mb-4 flex items-center justify-between"><div><p className="eyebrow !text-[#879287]">PORTFOLIO</p><h2 className="mt-1 text-lg font-bold">Your properties</h2></div><Link to="/properties" className="text-xs font-bold text-[#315c40]">View all →</Link></div>
        {loading ? <div className="rounded-xl border bg-white p-8 text-center text-sm text-gray-500">Loading your properties…</div> : properties.length === 0 ? <div className="rounded-xl border border-dashed border-[#d5ddd2] bg-white p-10 text-center"><span className="text-3xl">⌂</span><h3 className="mt-3 font-bold">Start with your first rental</h3><p className="mx-auto mt-1 max-w-xs text-sm text-gray-500">Add a house to organize tenant details, lease terms, and rent in one place.</p><button className="mt-4 rounded-lg bg-[#264937] px-4 py-2 text-xs font-bold text-white" onClick={() => setShowForm(true)}>Add your first property</button></div> : <div className="grid gap-4 md:grid-cols-2">{properties.slice(0, 4).map((property, index) => <article key={property.id} className="overflow-hidden rounded-xl border border-[#e5e9e1] bg-white"><div className={`property-card-cover cover-${index % 4}`}><span className="property-type">RESIDENTIAL</span><span className="property-house">⌂</span></div><div className="p-4"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><Link to={`/properties/${property.id}`} className="truncate font-bold text-[#25352b] hover:text-[#537250]">{property.name}</Link><p className="mt-1 truncate text-xs text-gray-500">{property.address || 'Address not added'}</p></div><span className="status-pill">{property.status || 'Active'}</span></div><div className="mt-4 flex items-end justify-between border-t border-[#eef0eb] pt-3"><div><p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Listed rent</p><p className="mt-1 font-bold text-[#263a2d]">₱{Number(property.monthly_rent || 0).toLocaleString()}<span className="ml-1 text-[11px] font-normal text-gray-500">/ mo</span></p></div><button onClick={() => createRegistrationLink(property.id)} className="text-[11px] font-bold text-[#315c40] hover:underline">Tenant QR ↗</button></div></div></article>)}</div>}
      </section>
      <section><div className="mb-4"><p className="eyebrow !text-[#879287]">TENANCY</p><h2 className="mt-1 text-lg font-bold">Active leases</h2></div><div className="overflow-hidden rounded-xl border border-[#e5e9e1] bg-white">{active.length === 0 ? <div className="p-8 text-center text-sm text-gray-500">No active leases yet.<Link to="/leases" className="mt-2 block font-bold text-[#315c40]">Set up a lease →</Link></div> : active.slice(0, 6).map((lease) => <div key={lease.id} className="flex items-center gap-3 border-b border-[#eef0eb] p-4 last:border-0"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#e9efe3] text-sm font-bold text-[#385840]">{(lease.tenants?.full_name || 'T').slice(0, 1).toUpperCase()}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{lease.tenants?.full_name || 'Tenant'}</p><p className="truncate text-xs text-gray-500">{lease.properties?.name || 'Rental property'}</p></div><p className="shrink-0 text-xs font-bold">₱{Number(lease.monthly_rent || 0).toLocaleString()}</p></div>)}<Link to="/leases" className="block border-t border-[#eef0eb] bg-[#fbfcf9] p-3 text-center text-xs font-bold text-[#315c40]">View lease management →</Link></div><div className="mt-4 rounded-xl border border-[#e5e9e1] bg-white p-5"><div className="flex items-start justify-between"><div><p className="text-sm font-bold">Rent collection</p><p className="mt-1 text-xs text-gray-500">Record and review tenant payments.</p></div><span className="text-lg text-[#5f8063]">↗</span></div><Link to="/payments" className="mt-4 block rounded-lg bg-[#eff3eb] px-3 py-2.5 text-center text-xs font-bold text-[#315c40]">Open payments →</Link></div></section>
    </div>
    {showForm && <Modal title="Add a rental property" onClose={() => setShowForm(false)}><form onSubmit={addProperty} className="space-y-4"><Field label="Property name"><input required placeholder="e.g. Acacia House" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field><Field label="Property address"><textarea rows="2" placeholder="Street, city, province" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field><Field label="Listed monthly rent"><div className="money-input"><span>₱</span><input required min="1" type="number" value={form.monthly_rent} onChange={(e) => setForm({ ...form, monthly_rent: e.target.value })} /></div></Field><ModalActions onCancel={() => setShowForm(false)} submit="Save property" /></form></Modal>}
    {registrationUrl && <Modal title="Tenant registration QR" onClose={() => setRegistrationUrl('')}><QRGenerator registrationUrl={registrationUrl} /></Modal>}
  </AppShell>;
}

function Metric({ label, value, detail, icon }) { return <div className="metric-card"><div className="flex items-start justify-between"><div><p className="metric-label">{label}</p><p className="metric-value">{value}</p><p className="metric-detail">{detail}</p></div><span className="metric-icon">{icon}</span></div><div className="metric-line" /></div>; }
function Modal({ title, onClose, children }) { return <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#102319]/50 p-4 backdrop-blur-[2px]"><div className="w-full max-w-lg rounded-2xl border border-[#e7ebe3] bg-white p-6 shadow-2xl"><div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-bold">{title}</h2><button aria-label="Close" onClick={onClose} className="rounded-lg px-2 py-1 text-gray-400 hover:bg-gray-100">✕</button></div>{children}</div></div>; }
function Field({ label, children }) { return <label className="form-field"><span>{label}</span>{children}</label>; }
function ModalActions({ onCancel, submit }) { return <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={onCancel} className="modal-cancel">Cancel</button><button className="modal-submit">{submit}</button></div>; }
