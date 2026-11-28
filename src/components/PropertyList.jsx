import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import AppShell from './AppShell';

export default function PropertyList() {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => { fetchProperties(); }, []);
  async function fetchProperties() {
    const { data, error: err } = await supabase.from('properties').select('*').order('created_at', { ascending: false });
    if (err) setError(err.message);
    setProperties(data || []); setLoading(false);
  }
  return <AppShell title="Properties" description="Your rental houses and their key details." action={<Link className="shell-action" to="/dashboard">＋ Add property</Link>}>
    {error && <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    <div className="mb-4 flex items-center justify-between"><div><p className="eyebrow !text-[#879287]">PORTFOLIO</p><h2 className="mt-1 text-lg font-bold">All properties</h2></div><span className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-gray-600">{properties.length} total</span></div>
    {loading ? <div className="rounded-xl border bg-white p-10 text-center text-sm text-gray-500">Loading properties…</div> : properties.length === 0 ? <div className="rounded-xl border border-dashed border-[#d5ddd2] bg-white p-10 text-center"><span className="text-3xl">⌂</span><h3 className="mt-3 font-bold">Your portfolio is ready to grow</h3><p className="mt-1 text-sm text-gray-500">Add your first rental property from the overview.</p><Link to="/dashboard" className="mt-4 inline-block rounded-lg bg-[#264937] px-4 py-2 text-xs font-bold text-white">Go to overview</Link></div> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{properties.map((property, index) => <article key={property.id} className="overflow-hidden rounded-xl border border-[#e4e9e1] bg-white"><div className={`property-card-cover cover-${index % 4}`}><span className="property-type">RESIDENTIAL</span><span className="property-house">⌂</span></div><div className="p-4"><div className="flex items-start justify-between gap-2"><div><Link to={`/properties/${property.id}`} className="font-bold text-[#25352b] hover:text-[#537250]">{property.name}</Link><p className="mt-1 text-xs text-gray-500">{property.address || 'Address not set'}</p></div><span className="status-pill">{property.status || 'Active'}</span></div><div className="mt-4 flex items-end justify-between border-t border-[#eef0eb] pt-3"><div><p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Listed monthly rent</p><p className="mt-1 font-bold">₱{Number(property.monthly_rent || 0).toLocaleString()}</p></div><Link to={`/properties/${property.id}`} className="text-xs font-bold text-[#315c40]">Details →</Link></div></div></article>)}</div>}
  </AppShell>;
}
