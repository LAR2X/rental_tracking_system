import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export default function TenantRegister() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [validated, setValidated] = useState(false);

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    id_number: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    address: '',
  });

  useEffect(() => {
    if (!token) {
      setError('No registration token provided.');
      return;
    }

    async function validateToken() {
      const { data, error: err } = await supabase
        .from('registration_tokens')
        .select(
          `
          property_id,
          properties (
            id,
            name,
            address,
            unit_name,
            monthly_rent
          )
        `
        )
        .eq('token', token)
        .eq('is_active', true)
        .gt('expires_at', new Date().toISOString())
        .maybeSingle();

      if (err || !data) {
        setError(err ? `Could not validate this QR code: ${err.message}` : 'This QR code is invalid, expired, or has already been used.');
        return;
      }

      if (!data.properties) {
        setError('The property for this QR code could not be found. Ask the landlord to generate a new code.');
        return;
      }

      setProperty(data.properties);
      setValidated(true);
    }

    validateToken();
  }, [token]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    const { data, error: err } = await supabase.rpc('register_tenant_via_qr', {
      p_token: token,
      p_property_id: property?.id,
      p_full_name: form.full_name,
      p_email: form.email,
      p_phone: form.phone,
      p_id_number: form.id_number,
      p_emergency_contact_name: form.emergency_contact_name,
      p_emergency_contact_phone: form.emergency_contact_phone,
      p_address: form.address,
    });

    if (err || !data?.success) {
      setError(err?.message || data?.message || 'Registration failed.');
      setSubmitting(false);
      return;
    }

    setSuccess(true);
    setSubmitting(false);
  }

  if (!validated && !error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Validating QR code...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-lg text-center">
          <h2 className="text-xl font-bold text-red-600 mb-2">Invalid QR Code</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={() => navigate('/')}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8">
      <div className="max-w-xl mx-auto">
        {success ? (
          <div className="bg-white p-8 rounded-2xl shadow-lg text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Profile Created!</h2>
            <p className="text-gray-600 mb-6">
              Your tenant profile has been submitted and is awaiting landlord approval.
            </p>
            <button
              onClick={() => navigate('/')}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700"
            >
              Go to Home
            </button>
          </div>
        ) : (
          <>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 mb-6">
              <h2 className="text-lg font-bold text-gray-900 mb-1">Register as Tenant</h2>
              <p className="text-sm text-gray-500 mb-3">
                Property: <span className="font-medium">{property?.unit_name || property?.name}</span>
              </p>
              <p className="text-sm text-gray-500">
                {property?.address}<br />
                Monthly Rent: {property?.monthly_rent ? '₱' + Number(property.monthly_rent).toLocaleString() : 'N/A'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="bg-white p-8 rounded-2xl shadow-lg space-y-4">
              <h2 className="text-xl font-bold text-gray-900 mb-2">Tenant Profile</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  placeholder="Full Name"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
                <input
                  type="email"
                  placeholder="Email Address"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  placeholder="Phone Number"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
                <input
                  placeholder="ID Number (optional)"
                  value={form.id_number}
                  onChange={(e) => setForm({ ...form, id_number: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  placeholder="Emergency Contact Name"
                  value={form.emergency_contact_name}
                  onChange={(e) => setForm({ ...form, emergency_contact_name: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
                <input
                  placeholder="Emergency Contact Phone"
                  value={form.emergency_contact_phone}
                  onChange={(e) => setForm({ ...form, emergency_contact_phone: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>

              <textarea
                placeholder="Current Address"
                rows={3}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              />

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 transition"
              >
                {submitting ? 'Creating Profile...' : 'Create My Profile'}
              </button>
            </form>

            <p className="mt-4 text-sm text-gray-500 text-center">
              Your account will be created as <strong>pending</strong> until the landlord approves it.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
