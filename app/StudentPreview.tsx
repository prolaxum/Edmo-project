import { useState } from "react";
import { CheckCircle2, CalendarDays, Landmark, RotateCcw } from "lucide-react";
import { checks, consentText, type Brief, type Asset } from "../domain/content";

// All inputs stay in this component. Previewing registration never contacts
// the API, records a student, sends email or increments the forecast.
export function StudentPreview({
  asset,
  form,
  brief,
}: {
  asset: Asset;
  form: Asset;
  brief: Brief;
}) {
  const landing = asset.name === "Landing page";
  const [register, setRegister] = useState(!landing);
  const [complete, setComplete] = useState(false);
  const [consent, setConsent] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [attempted, setAttempted] = useState(false);
  const preview = register ? form : asset;
  const ready = !checks(preview).length;
  const validName = !!name.trim();
  const validEmail = /^[a-z0-9._+-]+@example\.edu$/i.test(email.trim());

  function reset() {
    setComplete(false);
    setRegister(!landing);
    setConsent(false);
    setAttempted(false);
    setEmail("");
    setName("");
  }
  return (
    <article>
      <div className="row">
        <strong>Student preview</strong>
        <small>Simulation only</small>
      </div>
      <section className="student-view">
        <div className="university">
          <Landmark /> Connected University
        </div>
        <div className="student-content">
          <small>
            <CalendarDays />
            {brief.date} · {brief.time} ET · {brief.type}
          </small>
          {complete ? (
            <div role="status">
              <h3>
                <CheckCircle2 />
                Registration simulated
              </h3>
              <p>
                {name.trim()}, you’ve previewed registration for {brief.title}.
              </p>
              <p>
                {consent
                  ? "Email opt-in selected."
                  : "Email opt-in left unchecked."}{" "}
                No details were saved or sent.
              </p>
              <button type="button" onClick={reset}>
                <RotateCcw />
                Try again
              </button>
            </div>
          ) : (
            <>
              <h3>{preview.headline}</h3>
              <p>{preview.description}</p>
              {!register ? (
                <button
                  className="primary"
                  type="button"
                  onClick={() => setRegister(true)}
                >
                  Register now
                </button>
              ) : (
                <form
                  autoComplete="off"
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault();
                    setAttempted(true);
                    if (ready && validName && validEmail) setComplete(true);
                  }}
                >
                  <div className="row">
                    <small>Use fictional details only.</small>
                    <button
                      className="sample-data"
                      type="button"
                      onClick={() => {
                        setName("Taylor Reed");
                        setEmail("taylor@example.edu");
                      }}
                    >
                      Fill example
                    </button>
                  </div>
                  <label>
                    Full name
                    <input
                      required
                      maxLength={80}
                      autoComplete="off"
                      placeholder="Taylor Reed"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      aria-invalid={attempted && !validName}
                    />
                  </label>
                  {attempted && !validName && (
                    <small role="alert">Enter a fictional name.</small>
                  )}
                  <label>
                    Email address
                    <input
                      required
                      maxLength={100}
                      type="email"
                      autoComplete="off"
                      placeholder="taylor@example.edu"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      aria-invalid={attempted && !validEmail}
                    />
                  </label>
                  {attempted && !validEmail && (
                    <small role="alert">
                      Use a fictional @example.edu address.
                    </small>
                  )}
                  {form.consent && (
                    <label className="line">
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                      />
                      {consentText}
                    </label>
                  )}
                  {!ready && (
                    <div className="warn">
                      Resolve the form checks before testing registration.
                    </div>
                  )}
                  <button className="primary wide" disabled={!ready}>
                    Test registration
                  </button>
                  {landing && (
                    <button type="button" className="wide" onClick={reset}>
                      Back to landing page
                    </button>
                  )}
                </form>
              )}
            </>
          )}
        </div>
      </section>
      <small>This preview never submits data or sends emails.</small>
    </article>
  );
}
