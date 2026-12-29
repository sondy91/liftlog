import { useEffect, useRef, useState } from 'react'

type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> }
type DetectorClass = { new(options: { formats: string[] }): Detector; getSupportedFormats(): Promise<string[]> }

export function BarcodeScanner({ onScan, onClose }: { onScan: (code: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let stream: MediaStream | undefined
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const stop = () => { stream?.getTracks().forEach((track) => track.stop()); if (timer) clearTimeout(timer) }
    async function start() {
      const Scanner = (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector
      if (!window.isSecureContext || !navigator.mediaDevices) throw new Error('Camera scanning needs HTTPS or localhost. You can still type the barcode below.')
      if (!Scanner) throw new Error('Camera scanning is unavailable in this browser. On your Pixel, use Chrome, or type the barcode.')
      const supported = await Scanner.getSupportedFormats()
      if (cancelled) return
      const formats = ['ean_13', 'ean_8', 'upc_a', 'upc_e'].filter((format) => supported.includes(format))
      if (!formats.length) throw new Error('This browser cannot read food barcodes. Type the barcode instead.')
      const detector = new Scanner({ formats })
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false })
      if (cancelled) { stop(); return }
      const video = videoRef.current!
      video.srcObject = stream
      await video.play()
      if (cancelled) { stop(); return }
      setReady(true)
      async function scan() {
        if (cancelled) return
        try {
          const codes = await detector.detect(video)
          const code = codes.find((result) => /^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(result.rawValue))
          if (code) { cancelled = true; stop(); onScan(code.rawValue); return }
        } catch { /* A video frame may not be ready yet. */ }
        if (!cancelled) timer = setTimeout(() => void scan(), 250)
      }
      void scan()
    }
    void start().catch((e: unknown) => {
      stop()
      if (!cancelled) setError(e instanceof DOMException && e.name === 'NotAllowedError' ? 'Camera permission was declined. Type the barcode or allow camera access in your browser settings.' : e instanceof Error ? e.message : 'Could not open the camera. Type the barcode instead.')
    })
    const onVisibility = () => { if (document.hidden) { cancelled = true; stop(); setError('Camera paused. Close and reopen the scanner to continue.') } }
    document.addEventListener('visibilitychange', onVisibility)
    return () => { cancelled = true; stop(); document.removeEventListener('visibilitychange', onVisibility) }
    // onScan is fixed for the lifetime of the opened scanner.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return <section className="scanner" aria-label="Barcode camera">
    {error ? <p role="status">{error}</p> : <><video ref={videoRef} autoPlay playsInline muted /><div className="scan-guide" aria-hidden="true" /><p>{ready ? 'Center the barcode inside the frame.' : 'Opening camera…'}</p></>}
    <button className="secondary" onClick={onClose}>Close camera</button>
  </section>
}
