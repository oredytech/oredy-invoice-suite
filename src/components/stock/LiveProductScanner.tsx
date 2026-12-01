import { useEffect, useRef, useState } from 'react';
import { Loader2, ScanLine } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function LiveProductScanner({ active, onFrame }: { active: boolean; onFrame: (image: string) => Promise<boolean> }) {
  const video = useRef<HTMLVideoElement>(null);
  const handler = useRef(onFrame);
  handler.current = onFrame;
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let frames = 0;
    const stop = () => stream?.getTracks().forEach(track => track.stop());
    setError('');
    const read = async () => {
      if (cancelled) return;
      const element = video.current;
      if (!element || !element.videoWidth) { timer = setTimeout(read, 500); return; }
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1280 / element.videoWidth);
      canvas.width = Math.round(element.videoWidth * scale);
      canvas.height = Math.round(element.videoHeight * scale);
      const context = canvas.getContext('2d');
      if (!context) return;
      context.drawImage(element, 0, 0, canvas.width, canvas.height);
      setReading(true);
      try {
        const found = await handler.current(canvas.toDataURL('image/jpeg', 0.8));
        if (cancelled) return;
        if (found) { stop(); return; }
        frames += 1;
        if (frames >= 10) {
          setError('Aucun produit identifié. Rapprochez l’étiquette, relancez le scan ou recherchez le nom.');
          stop(); return;
        }
        timer = setTimeout(read, 3000);
      } catch (cause) {
        if (!cancelled) { setError(cause instanceof Error ? cause.message : 'Lecture indisponible. Recherchez le produit par son nom.'); stop(); }
      } finally { if (!cancelled) setReading(false); }
    };
    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Caméra indisponible sur cet appareil. Recherchez le produit par son nom.');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (cancelled) { stop(); return; }
        const element = video.current;
        if (!element) { stop(); return; }
        element.srcObject = stream;
        await element.play();
        timer = setTimeout(read, 800);
      } catch {
        stop();
        if (!cancelled) setError('Caméra inaccessible. Autorisez son accès ou recherchez le produit par son nom.');
      }
    };
    void start();
    return () => { cancelled = true; clearTimeout(timer); stop(); };
  }, [active, attempt]);

  if (!active) return null;
  return <div className="space-y-2">
    {!error && <div className="relative aspect-video overflow-hidden rounded-xl border bg-muted">
      <video ref={video} autoPlay playsInline muted aria-label="Scanner vidéo du produit" className="h-full w-full object-cover" />
      <div className="pointer-events-none absolute inset-[15%] rounded-xl border-2 border-primary" />
      <span className="absolute bottom-2 left-2 right-2 flex items-center justify-center gap-2 rounded-md bg-background/90 p-2 text-sm text-foreground">
        {reading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
        {reading ? 'Identification en cours…' : 'Placez le nom ou l’étiquette dans le cadre'}
      </span>
    </div>}
    {error && <><p role="alert" className="text-sm text-destructive">{error}</p><Button variant="outline" onClick={() => setAttempt(x => x + 1)}><ScanLine /> Relancer le scan</Button></>}
  </div>;
}