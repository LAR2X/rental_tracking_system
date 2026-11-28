import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import AppShell from './AppShell';

export default function LandlordAccess() {
  const [users, setUsers] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => { loadUsers(); }, []);

  async function loadUsers() {
    const { data, error: loadError } = await supabase.rpc('list_landlord_access');
    if (loadError) setError(loadError.message);
    const rows = data || [];
    setUsers(rows);
    setDrafts(Object.fromEntries(rows.map((user) => [user.email, { role: user.role, is_active: user.is_active }])));
    setLoading(false);
  }

  async function saveUser(userEmail, role, isActive) {
    setSaving(true); setError(''); setNotice('');
    const { error: saveError } = await supabase.rpc('set_landlord_access', {
      p_email: userEmail,
      p_role: role,
      p_is_active: isActive,
    });
    setSaving(false);
    if (saveError) { setError(saveError.message); return false; }
    setNotice(`Access updated for ${userEmail}.`);
    await loadUsers();
    return true;
  }

  async function addUser(event) {
    event.preventDefault();
    if (await saveUser(email, 'landlord', true)) setEmail('');
  }

  return <AppShell title="Landlord access" description="Choose which email addresses can enter the landlord workspace.">
    {error && <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    {notice && <div role="status" className="mb-5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">{notice}</div>}

    <form onSubmit={addUser} className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-[#e4e9e1] bg-white p-5">
      <label className="form-field min-w-64 flex-1">Email address<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="landlord@example.com" /></label>
      <button disabled={saving} className="shell-action border-0 disabled:opacity-50">{saving ? 'Saving…' : '＋ Allow landlord'}</button>
      <p className="basis-full text-xs text-gray-500">Add an email before or after the person creates a Supabase account. They must sign in with this same email.</p>
    </form>

    <section className="overflow-hidden rounded-xl border border-[#e4e9e1] bg-white">
      <div className="border-b border-[#e9ede7] px-5 py-4"><p className="eyebrow !text-[#879287]">APPROVED ACCOUNTS</p><h2 className="mt-1 font-bold">Landlord users</h2></div>
      <div className="overflow-x-auto"><table className="w-full text-left">
        <thead><tr className="table-head"><th className="px-5 py-3">Email</th><th className="px-5 py-3">Role</th><th className="px-5 py-3">Access</th><th className="px-5 py-3">Action</th></tr></thead>
        <tbody>{loading ? <tr><td colSpan="4" className="p-10 text-center text-sm text-gray-500">Loading user access…</td></tr>
          : users.length === 0 ? <tr><td colSpan="4" className="p-10 text-center text-sm text-gray-500">No landlord accounts found.</td></tr>
            : users.map((user) => {
              const draft = drafts[user.email] || { role: user.role, is_active: user.is_active };
              return <tr key={user.email} className="table-row">
                <td className="px-5 py-4 text-sm font-semibold">{user.email}</td>
                <td className="px-5 py-4"><select aria-label={`Role for ${user.email}`} value={draft.role} onChange={(event) => setDrafts({ ...drafts, [user.email]: { ...draft, role: event.target.value } })} className="rounded border border-gray-200 bg-white px-2 py-1 text-sm"><option value="landlord">Landlord</option><option value="admin">Admin</option></select></td>
                <td className="px-5 py-4"><span className={`status-tag ${draft.is_active ? 'good' : 'quiet'}`}>{draft.is_active ? 'Active' : 'Blocked'}</span></td>
                <td className="px-5 py-4"><div className="flex flex-wrap gap-2"><button type="button" disabled={saving} onClick={() => setDrafts({ ...drafts, [user.email]: { ...draft, is_active: !draft.is_active } })} className="rounded-lg border border-[#dfe5dc] px-3 py-2 text-xs font-bold text-[#405548]">{draft.is_active ? 'Block' : 'Allow'}</button><button type="button" disabled={saving} onClick={() => saveUser(user.email, draft.role, draft.is_active)} className="rounded-lg bg-[#264937] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Save</button></div></td>
              </tr>;
            })}
        </tbody>
      </table></div>
    </section>
  </AppShell>;
}
