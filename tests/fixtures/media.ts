import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

export function fixtureVideo(path: string, incompatible = false) {
  const binary = process.env.MEDIA_TEST_FFMPEG ?? "ffmpeg";
  const available = execFileSync(binary, ["-hide_banner", "-encoders"], { encoding: "utf8" });
  const codec = incompatible ? "mpeg4" : available.includes("libx264") ? "libx264" : "libopenh264";
  execFileSync(binary, ["-v", "error", "-f", "lavfi", "-i", "testsrc2=size=320x180:rate=24",
    "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=44100", "-t", "6",
    "-c:v", codec, "-pix_fmt", "yuv420p", "-c:a", "aac", "-movflags", "+faststart", "-y", path],
  { stdio: ["ignore", "pipe", "pipe"], timeout: 15_000 });
  return readFileSync(path);
}

export function fixturePdf() {
  const content = "BT /F1 18 Tf 24 205 Td (Documento sintetico de prueba) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 360 240] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    "<< /Length " + content.length + " >>\nstream\n" + content + "\nendstream",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const positions = objects.map((body, i) => {
    const offset = pdf.length;
    pdf += (i + 1) + " 0 obj\n" + body + "\nendobj\n";
    return offset;
  });
  const xref = pdf.length;
  pdf += "xref\n0 6\n0000000000 65535 f \n";
  for (const offset of positions) pdf += String(offset).padStart(10, "0") + " 00000 n \n";
  pdf += "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
  return Buffer.from(pdf);
}

export const captions = Buffer.from("WEBVTT\n\n00:00:00.000 --> 00:00:04.500\nSubtítulo sintético de prueba\n");
