import { FileDown } from "lucide-react";
import { useState } from "react";
import type { RecordSet } from "../domain/planner";

export function ExportPlan({
  s,
  dirty = false,
}: {
  s: RecordSet;
  dirty?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function download() {
    setBusy(true);
    setError(false);
    try {
      const { planPdf } = await import("../domain/plan-pdf");
      const bytes = await planPdf(s);
      const url = URL.createObjectURL(
        new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download =
        "EDMO-" +
        s.brief!.date +
        "-" +
        (s.brief!.title.replace(/[^a-z0-9]+/gi, "-").slice(0, 55) ||
          "campaign") +
        ".pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="export-plan">
      <button
        className="wide"
        disabled={dirty || busy}
        onClick={download}
        type="button"
      >
        <FileDown />
        {busy ? "Preparing PDF…" : "Export plan PDF"}
      </button>
      {dirty && <small>Save or discard edits before exporting.</small>}
      {error && (
        <p role="alert">Couldn’t generate the PDF. Please try again.</p>
      )}
    </div>
  );
}
