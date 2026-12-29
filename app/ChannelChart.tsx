import { useState } from "react";
import { forecastRows, type Option } from "../domain/content";

export function ChannelChart({ options }: { options: Option[] }) {
  const [metric, setMetric] = useState<"registrations" | "budget">(
    "registrations",
  );
  const rows = forecastRows(options);
  const largest = Math.max(1, ...rows.map((row) => row[metric]));
  return (
    <section className="chart" aria-label="Channel breakdown">
      <div className="chart-mode" role="group" aria-label="Chart metric">
        {(["registrations", "budget"] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={metric === key}
            onClick={() => setMetric(key)}
          >
            {key === "registrations" ? "Registrations" : "Budget"}
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <p>Select channels to compare their forecasts.</p>
      ) : (
        <div className="chart-rows" aria-live="polite">
          {rows.map((row) => (
            <div className="chart-row" key={row.name}>
              <div className="row">
                <span>{row.name}</span>
                <strong>
                  {metric === "budget" ? "$" : ""}
                  {row[metric].toLocaleString("en-US")}
                </strong>
              </div>
              <div aria-hidden="true" className="track">
                <div style={{ width: (100 * row[metric]) / largest + "%" }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
