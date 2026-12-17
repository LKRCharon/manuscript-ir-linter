import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex } from "@noble/hashes/utils";
import { version } from "../package.json";

export interface SourceBinding {
  source_sha256: string;
  exemplar_sha256?: string;
  engine_version: string;
  section?: string;
}

const digest = (text: string) => bytesToHex(sha256(text));

export function bindSource(
  target: string,
  exemplar?: string,
  section?: string,
): SourceBinding {
  return {
    source_sha256: digest(target),
    ...(exemplar ? { exemplar_sha256: digest(exemplar) } : {}),
    engine_version: version,
    ...(section ? { section } : {}),
  };
}

export function isBinding(value: unknown): value is SourceBinding {
  if (!value || typeof value !== "object") return false;
  const b = value as SourceBinding;
  const hash = (x: unknown) =>
    typeof x === "string" && /^[a-f0-9]{64}$/.test(x);
  return (
    hash(b.source_sha256) &&
    (b.exemplar_sha256 === undefined || hash(b.exemplar_sha256)) &&
    typeof b.engine_version === "string" &&
    !!b.engine_version.trim() &&
    (b.section === undefined || typeof b.section === "string")
  );
}

export function sourceStatus(
  audit: { binding?: SourceBinding; mode: string },
  target?: string,
  exemplar?: string,
) {
  const b = audit.binding;
  if (!b) return "UNVERIFIED";
  if (target !== undefined && digest(target) !== b.source_sha256)
    return "STALE";
  if (
    b.exemplar_sha256 &&
    exemplar !== undefined &&
    digest(exemplar) !== b.exemplar_sha256
  )
    return "STALE";
  if (
    target === undefined ||
    (audit.mode === "adapt" && !b.exemplar_sha256) ||
    (b.exemplar_sha256 && exemplar === undefined)
  )
    return "UNVERIFIED";
  return "MATCH";
}
