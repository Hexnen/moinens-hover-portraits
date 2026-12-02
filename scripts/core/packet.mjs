// "Show to all" packet (proposal P7, §5 point 6). Pure. The GM's page builds it from what IT decided (visibility.mjs
// showAllPicture: the disguise is kept); receivers read nothing from documents they may not see: they only check the
// scene they view and clean the packet here (the bus schema: anything malformed is dropped).
import { clamp } from "./num.mjs";
import { usablePath } from "./visibility.mjs";
import { cleanCrop } from "./crop.mjs";
import { cleanText, NAME_MAX } from "../vendor/identity-pure.mjs";

export const SHOW_MS = Object.freeze({ min: 1000, max: 30000, step: 500, initial: 6000 });
const ID = /^[A-Za-z0-9]{16}$/;

/** Depth info as ai-gen's index gives it ({depth, format, sidecar, rev}); only the fields the loader needs. */
export function cleanDepth(d) {
  if (!d || typeof d !== "object") return null;
  const depth = usablePath(d.depth);
  if (!depth) return null;
  const format = typeof d.format === "string" && /^[a-z0-9-]{1,16}$/i.test(d.format) ? d.format : null;
  const rev = Number.isFinite(Number(d.rev)) && d.rev !== null && d.rev !== "" ? Number(d.rev) : (typeof d.rev === "string" && /^[\w.-]{1,40}$/.test(d.rev) ? d.rev : null);
  return { depth, format, sidecar: d.sidecar === false ? false : !!d.sidecar, rev };
}

/** "#rrggbb" (lower case) or "": the frame accent the sender chose. */
export const cleanHex = (v) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim().toLowerCase() : "");

/** Build (sender) or clean (receiver) a packet. The sender decides the picture, its token-art fallback (a 404 portrait),
 *  the crop preset and the frame accent; the receiver uses them as they come. null = invalid. */
export function cleanPacket(p) {
  if (!p || typeof p !== "object") return null;
  const scene = typeof p.scene === "string" && ID.test(p.scene) ? p.scene : null;
  const token = typeof p.token === "string" && ID.test(p.token) ? p.token : null;
  const img = usablePath(p.img);
  if (!scene || !img) return null;
  const ms = clamp(Math.round(Number(p.ms) || SHOW_MS.initial), SHOW_MS.min, SHOW_MS.max);
  const fallback = usablePath(p.fallback);
  const out = { scene, token, img, video: p.video === true, name: cleanText(p.name, NAME_MAX), ms, depth: cleanDepth(p.depth),
    fallback: fallback && fallback !== img ? fallback : "", crop: cleanCrop(p.crop) || "full", accent: cleanHex(p.accent) };
  if (Number.isFinite(Number(p.at))) out.at = Number(p.at);
  if (Number.isFinite(Number(p.seed))) out.seed = Number(p.seed) >>> 0;
  if (typeof p.from === "string" && p.from.length <= 64) out.from = p.from;
  return out;
}

/** How long the receiver still shows it: the packet's duration minus the time already gone since `at` (server ms). */
export function remainingMs(packet, serverNow) {
  if (!packet) return 0;
  const at = Number(packet.at), now = Number(serverNow);
  if (!Number.isFinite(at) || !Number.isFinite(now)) return packet.ms;
  return clamp(packet.ms - Math.max(0, now - at), 0, packet.ms);
}
