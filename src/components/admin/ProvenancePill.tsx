import type { ProvenanceTag } from "@/lib/studio-provenance";

export function ProvenancePill({ tag }: { tag: ProvenanceTag }) {
  return (
    <span className="studio-provenance" title={tag.title} aria-label={`${tag.kind}. ${tag.title}`}>
      {tag.kind}
    </span>
  );
}
