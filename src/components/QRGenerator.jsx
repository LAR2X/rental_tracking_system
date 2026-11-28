import { useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';

export default function QRGenerator({ registrationUrl }) {
  const [downloadReady, setDownloadReady] = useState(false);
  const qrRef = useRef(null);

  if (!registrationUrl) return null;

  return (
    <div className="rounded-xl border border-[#e4e9e1] bg-white p-5">
      <h3 className="mb-2 text-lg font-bold text-[#26392d]">Tenant registration QR</h3>
      <p className="mb-4 text-xs leading-5 text-gray-500">
        Share this QR code with prospective tenants. They scan it with their phone camera to create their own profile.
      </p>

      <div className="mb-4 flex flex-col items-center justify-center rounded-xl border border-[#e9ede7] bg-[#fbfcf9] p-4">
        <QRCodeCanvas
          ref={qrRef}
          value={registrationUrl}
          size={200}
          level="H"
        />
        <p className="mt-3 text-xs text-gray-500 text-center">
          {registrationUrl.length > 60
            ? registrationUrl.slice(0, 60) + '...'
            : registrationUrl}
        </p>
      </div>

      <button
        onClick={() => {
          setDownloadReady(true);
          const canvas = qrRef.current;
          if (!canvas) return;
          const link = document.createElement('a');
          link.download = 'tenant-registration-qr.png';
          link.href = canvas.toDataURL('image/png');
          link.click();
          setTimeout(() => setDownloadReady(false), 1500);
        }}
        className="flex items-center gap-2 rounded-lg bg-[#264937] px-4 py-2 text-xs font-bold text-white hover:bg-[#1d392a]"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
        </svg>
        Download QR
      </button>
      {downloadReady && (
        <p className="mt-2 text-xs text-green-600">QR image ready to print.</p>
      )}
    </div>
  );
}
