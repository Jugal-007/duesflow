'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Eraser,
  Loader2,
  MapPin,
  PenTool,
  ShieldCheck,
} from 'lucide-react';
import type { DeliveryHandshake } from '@/types/database';
import { useWorkspace } from '@/components/PlanSwitcher';
import { UpgradeGate } from '@/components/UpgradeGate';

export interface DeliverySignaturePadProps {
  invoiceId: string;
  defaultEmail?: string;
  onVerified: (handshake: DeliveryHandshake) => void;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read photo file.'));
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const img = new Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        const maxWidth = 960;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export function DeliverySignaturePad({
  invoiceId,
  defaultEmail = '',
  onVerified,
}: DeliverySignaturePadProps) {
  const { workspace } = useWorkspace();
  const formHeadingId = useId();
  const photoInputId = useId();
  const emailInputId = useId();
  const emailHelpId = useId();
  const errorRegionId = useId();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const [hasSigned, setHasSigned] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string>('');
  const [gpsCoords, setGpsCoords] = useState<string>('');
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'captured' | 'error'>('idle');
  const [verifiedEmail, setVerifiedEmail] = useState<string>(defaultEmail);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showUpgradeGate, setShowUpgradeGate] = useState(false);

  const initializeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(280, Math.round(rect.width));
    const height = 160;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#34d399';
  }, []);

  useEffect(() => {
    initializeCanvas();
  }, [initializeCanvas]);

  const getLocalCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    lastPointRef.current = getLocalCoords(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const prev = lastPointRef.current;
    if (!canvas || !ctx || !prev) return;

    const current = getLocalCoords(e);
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(current.x, current.y);
    ctx.stroke();

    lastPointRef.current = current;
    if (!hasSigned) setHasSigned(true);
    if (errorMsg) setErrorMsg(null);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    const canvas = canvasRef.current;
    if (canvas?.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  };

  const handleClearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    setHasSigned(false);
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setPhotoFile(file);
    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoPreviewUrl(compressed);
    } catch {
      setErrorMsg('Could not process selected photo. Try another image.');
    }
  };

  const handleUseDemoChallan = () => {
    setErrorMsg(null);
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 640, 360);
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 4;
      ctx.strokeRect(18, 18, 604, 324);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('DELIVERY CHALLAN VERIFIED', 44, 84);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '18px monospace';
      ctx.fillText(`INVOICE REF: ${invoiceId.slice(-8).toUpperCase()}`, 44, 136);
      ctx.fillText(`STAMPED: ${new Date().toISOString().slice(0, 10)}`, 44, 174);
      ctx.fillStyle = '#34d399';
      ctx.fillText('GOODS RECEIVED IN GOOD CONDITION', 44, 240);
      setPhotoFile(null);
      setPhotoPreviewUrl(canvas.toDataURL('image/jpeg', 0.85));
    }
  };

  const handleCaptureGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('error');
      return;
    }
    setGpsStatus('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = `${pos.coords.latitude.toFixed(4)},${pos.coords.longitude.toFixed(4)}`;
        setGpsCoords(coords);
        setGpsStatus('captured');
      },
      () => {
        setGpsStatus('error');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!photoPreviewUrl && !photoFile) {
      setErrorMsg('Upload or snap a delivery challan / goods photo first.');
      return;
    }

    if (!hasSigned || !canvasRef.current) {
      setErrorMsg('Please sign inside the buyer signature box.');
      return;
    }

    if (!verifiedEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(verifiedEmail.trim())) {
      setErrorMsg('Enter a valid buyer confirmation email address.');
      return;
    }

    const signatureDataUrl = canvasRef.current.toDataURL('image/png');
    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('invoiceId', invoiceId);
      formData.append('verifiedEmail', verifiedEmail.trim());
      formData.append('gpsCoords', gpsCoords);
      formData.append('signatureDataUrl', signatureDataUrl);
      formData.append('photoDataUrl', photoPreviewUrl);
      formData.append('plan', workspace.plan);
      if (photoFile) {
        formData.append('photo', photoFile);
      }

      const res = await fetch('/api/handshake/verify', {
        method: 'POST',
        body: formData,
      });

      const data = (await res.json()) as {
        handshake?: DeliveryHandshake;
        error?: string;
        code?: string;
      };

      if (res.status === 403 && data.code === 'HANDSHAKE_LIMIT_REACHED') {
        setShowUpgradeGate(true);
        return;
      }

      if (!res.ok || !data.handshake) {
        setErrorMsg(data.error ?? 'Failed to seal delivery handshake.');
        return;
      }

      onVerified(data.handshake);
    } catch {
      setErrorMsg('Network error while submitting delivery proof. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <form
        method="POST"
        onSubmit={handleSubmit}
        aria-labelledby={formHeadingId}
        className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-lg"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Step 1 • Zero-Dispute Delivery Handshake
            </span>
            <h2
              id={formHeadingId}
              className="mt-2 text-base font-semibold tracking-tight text-slate-100"
            >
              Confirm Goods Received &amp; Generate SHA-256 Proof
            </h2>
          </div>
        </div>

        {/* Delivery Photo Upload / Camera */}
        <div className="space-y-2">
          <label
            htmlFor={photoInputId}
            className="block text-xs font-medium text-slate-200"
          >
            Delivery Photo / Signed Challan <span aria-hidden="true" className="text-rose-400">*</span>
          </label>
          <div className="flex flex-col gap-3 rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-4">
            <div className="grid gap-2 sm:grid-cols-2">
              <label
                htmlFor={photoInputId}
                className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-xs font-medium text-slate-100 transition-colors hover:bg-slate-700"
              >
                <Camera className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <span>{photoPreviewUrl ? 'Replace Delivery Photo' : 'Snap or Upload Photo'}</span>
              </label>
              <button
                type="button"
                onClick={handleUseDemoChallan}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-4 py-2.5 text-xs font-medium text-indigo-200 transition-colors hover:bg-indigo-500/20 cursor-pointer"
              >
                <span>Use Sample Challan (Demo)</span>
              </button>
            </div>
            <input
              id={photoInputId}
              name="photo"
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoChange}
              className="sr-only"
            />
            {photoPreviewUrl ? (
              <div className="overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoPreviewUrl}
                  alt="Uploaded delivery challan preview"
                  className="max-h-48 w-full object-cover"
                />
              </div>
            ) : (
              <p className="text-center text-xs text-slate-400">
                Upload a photo of delivered goods or stamped challan (JPEG/PNG).
              </p>
            )}
          </div>
        </div>

        {/* HTML5 Canvas Signature Pad */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200">
              <PenTool className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Receiver Signature <span aria-hidden="true" className="text-rose-400">*</span>
            </span>
            <button
              type="button"
              onClick={handleClearSignature}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-white cursor-pointer"
            >
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
          <div className="overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              aria-label="Receiver signature drawing area"
              className="block h-40 w-full touch-none cursor-crosshair"
            />
          </div>
          <p className="text-[11px] text-slate-400">
            Draw your signature with a finger, stylus, or mouse.
          </p>
        </div>

        {/* Optional GPS Capture + Buyer Email */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-200">
              Delivery GPS Coordinates (Optional)
            </span>
            <button
              type="button"
              onClick={handleCaptureGps}
              disabled={gpsStatus === 'loading'}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 cursor-pointer disabled:opacity-60"
            >
              {gpsStatus === 'loading' ? (
                <Loader2 className="h-4 w-4 animate-spin text-indigo-400" aria-hidden="true" />
              ) : gpsStatus === 'captured' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <MapPin className="h-4 w-4 text-indigo-400" aria-hidden="true" />
              )}
              <span>
                {gpsCoords
                  ? `GPS Locked (${gpsCoords})`
                  : gpsStatus === 'error'
                  ? 'GPS Unavailable (Retry)'
                  : 'Capture GPS Location'}
              </span>
            </button>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor={emailInputId}
              className="block text-xs font-medium text-slate-200"
            >
              Buyer Confirmation Email <span aria-hidden="true" className="text-rose-400">*</span>
            </label>
            <input
              id={emailInputId}
              name="verifiedEmail"
              type="email"
              required
              value={verifiedEmail}
              onChange={(e) => {
                setVerifiedEmail(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby={emailHelpId}
              aria-invalid={errorMsg ? 'true' : undefined}
              placeholder="accounts@buyer.in"
              className="min-h-[44px] w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none sm:text-sm"
            />
            <span id={emailHelpId} className="block text-[11px] text-slate-400">
              Stamped into the immutable SHA-256 audit hash.
            </span>
          </div>
        </div>

        <div
          id={errorRegionId}
          aria-live="polite"
          className={
            errorMsg
              ? 'rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200'
              : 'sr-only'
          }
        >
          {errorMsg ?? ''}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-500 cursor-pointer disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Generating SHA-256 Proof...</span>
            </>
          ) : (
            <>
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Seal Delivery Handshake</span>
            </>
          )}
        </button>
      </form>

      <UpgradeGate
        feature="unlimited_handshakes"
        open={showUpgradeGate}
        onClose={() => setShowUpgradeGate(false)}
      />
    </>
  );
}

export default DeliverySignaturePad;
