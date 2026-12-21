/** Responde com um arquivo guardado no banco (foto ou áudio). Aceita Range, que o Safari exige para tocar áudio. */
export function serveBytes(req: Request, mime: string, data: Buffer, disposition = "inline") {
  const total = data.length;
  const headers: Record<string, string> = {
    "Content-Type": mime,
    "Cache-Control": "private, max-age=31536000, immutable",
    "Content-Disposition": disposition,
    "Accept-Ranges": "bytes",
  };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, total - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), total - 1) : total - 1;
    if (start > end || start >= total) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
    return new Response(new Uint8Array(data.subarray(start, end + 1)), {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${total}` },
    });
  }
  return new Response(new Uint8Array(data), { headers });
}
