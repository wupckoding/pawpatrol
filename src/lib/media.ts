/** Ajudas do navegador para foto e áudio (só no cliente). */

export function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/** Reduz a foto para no máximo `max` px e devolve um JPEG em data URL. */
export async function shrinkImage(file: Blob, max = 1280) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}

export type Recording = { stop: (cancel?: boolean) => void };

/**
 * Começa a gravar o microfone. `onTick` recebe os segundos gravados; `onDone` recebe o áudio em data URL
 * (ou null se foi cancelado). Para sozinho em `maxSeconds`. Lança erro se o microfone não for liberado.
 */
export async function record(onTick: (seconds: number) => void, onDone: (dataUrl: string | null) => void, maxSeconds = 120): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 });
  const chunks: Blob[] = [];
  const started = Date.now();
  let cancelled = false;
  const tick = setInterval(() => {
    const s = Math.round((Date.now() - started) / 1000);
    onTick(s);
    if (s >= maxSeconds && rec.state !== "inactive") rec.stop();
  }, 250);
  rec.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  rec.onstop = async () => {
    clearInterval(tick);
    stream.getTracks().forEach((t) => t.stop());
    if (cancelled || chunks.length === 0) return onDone(null);
    const mime = (rec.mimeType || type || "audio/webm").split(";")[0];
    const b64 = (await blobToDataUrl(new Blob(chunks))).split(",")[1] ?? "";
    onDone(`data:${mime};base64,${b64}`);
  };
  rec.start();
  onTick(0);
  return {
    stop: (cancel = false) => {
      cancelled = cancel;
      if (rec.state !== "inactive") rec.stop();
    },
  };
}
