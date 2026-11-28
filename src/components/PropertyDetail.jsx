import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import AppShell from './AppShell';

export default function PropertyDetail() {
  const { id } = useParams();
  const [property, setProperty] = useState(null);
  const [leases, setLeases] = useState([]);
  const [error, setError] = useState('');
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
  const activeLeases = leases.filter((lease) => lease.status === 'active');
  return <AppShell title={property?.name || 'Property details'} description={property?.address || 'Rental property information.'} action={<Link to="/leases" className="shell-action">＋ Manage leases</Link>}>
    {error && <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    {!property ? <div className="rounded-xl border bg-white p-10 text-center text-sm text-gray-500">Loading property…</div> : <>
      <div className="property-hero"><div><span className="property-type">RESIDENTIAL RENTAL</span><h2>{property.name}</h2><p>{property.address || 'Address not set'}</p></div><div className="hero-rent"><span>LISTED MONTHLY RENT</span><strong>₱{Number(property.monthly_rent || 0).toLocaleString()}</strong></div></div>
      <div className="mt-5 grid gap-4 sm:grid-cols-3"><div className="metric-card"><p className="metric-label">Lease records</p><p className="metric-value">{leases.length}</p></div><div className="metric-card"><p className="metric-label">Active tenancy</p><p className="metric-value">{activeLeases.length ? 'Occupied' : 'Vacant'}</p></div><div className="metric-card"><p className="metric-label">Current lease rent</p><p className="metric-value">₱{activeLeases.reduce((sum, lease) => sum + Number(lease.monthly_rent || 0), 0).toLocaleString()}</p></div></div>
      <div className="mt-7 overflow-hidden rounded-xl border border-[#e4e9e1] bg-white"><div className="border-b border-[#e9ede7] px-5 py-4"><p className="eyebrow !text-[#879287]">TENANCY HISTORY</p><h2 className="mt-1 font-bold">Leases for this property</h2></div><div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="table-head"><th className="px-5 py-3">Tenant</th><th className="px-5 py-3">Term</th><th className="px-5 py-3">Rent / month</th><th className="px-5 py-3">Status</th></tr></thead><tbody>{leases.length === 0 ? <tr><td colSpan="4" className="p-10 text-center"><p className="font-bold">No lease history</p><p className="mt-1 text-sm text-gray-500">Create a lease to start tracking this property.</p><Link to="/leases" className="mt-3 inline-block text-xs font-bold text-[#315c40]">Set up a lease →</Link></td></tr> : leases.map((lease) => <tr key={lease.id} className="table-row"><td className="px-5 py-4"><p className="font-bold">{lease.tenants?.full_name || 'Tenant not assigned'}</p><p className="mt-1 text-xs text-gray-500">{lease.tenants?.email || lease.tenants?.phone}</p></td><td className="px-5 py-4 text-xs">{lease.start_date || '—'} <span className="text-gray-400">to</span> {lease.end_date || 'Open ended'}</td><td className="px-5 py-4 text-sm font-bold">₱{Number(lease.monthly_rent || 0).toLocaleString()}</td><td className="px-5 py-4"><span className={`status-tag ${lease.status === 'active' ? 'good' : lease.status === 'pending' ? 'pending' : 'quiet'}`}>{lease.status}</span></td></tr>)}</tbody></table></div></div>
    </>}
  </AppShell>;
}
