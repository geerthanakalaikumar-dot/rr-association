"use client";

import { useState } from "react";
import { submitPublicEnquiry } from "@/lib/supabase/publicForms";

const inputClass =
  "w-full border border-line bg-ink/60 px-4 py-3 text-sm text-bone outline-none transition-colors duration-200 placeholder:text-fog/40 focus:border-gold/70 focus:bg-ink disabled:cursor-not-allowed disabled:opacity-60";

const labelClass = "mb-2 block text-[10px] tracking-widest2 text-fog";

type FormState = "idle" | "sending" | "success";

export default function ContactForms() {
  const [enquiry, setEnquiry] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
    company: "",
  });
  const [enquiryState, setEnquiryState] = useState<FormState>("idle");
  const [enquiryError, setEnquiryError] = useState<string | null>(null);

  async function handleEnquiry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enquiryState === "sending") return;

    setEnquiryError(null);
    if (enquiry.company) {
      setEnquiryState("success");
      return;
    }
    if (enquiry.name.trim().length < 2) {
      setEnquiryError("Enter your name.");
      return;
    }
    if (!enquiry.email.includes("@") || !enquiry.email.includes(".")) {
      setEnquiryError("Enter a valid email address.");
      return;
    }
    if (enquiry.message.trim().length < 10) {
      setEnquiryError("Tell us a little more about your enquiry (at least 10 characters).");
      return;
    }

    setEnquiryState("sending");
    const result = await submitPublicEnquiry({
      name: enquiry.name,
      email: enquiry.email,
      phone: enquiry.phone,
      message: enquiry.message,
    });

    if (result.ok) {
      setEnquiryState("success");
      setEnquiry({ name: "", email: "", phone: "", message: "", company: "" });
    } else {
      setEnquiryState("idle");
      setEnquiryError(result.message);
    }
  }

  return (
    <div className="mx-auto mt-16 max-w-2xl text-left">
      <form onSubmit={handleEnquiry} noValidate className="glass-panel border border-line/70 p-5 md:p-6">
        <p className="text-[10px] tracking-widest2 text-gold">PROJECT ENQUIRY</p>
        <h3 className="mt-1 font-display text-2xl text-bone">Tell us about your project</h3>
        <p className="mt-2 text-xs leading-relaxed text-fog">
          Share a few details and the team will get back to you.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="enquiry-name" className={labelClass}>
              NAME *
            </label>
            <input
              id="enquiry-name"
              value={enquiry.name}
              onChange={(event) => setEnquiry((current) => ({ ...current, name: event.target.value }))}
              disabled={enquiryState === "sending"}
              autoComplete="name"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="enquiry-email" className={labelClass}>
              EMAIL *
            </label>
            <input
              id="enquiry-email"
              type="email"
              inputMode="email"
              value={enquiry.email}
              onChange={(event) => setEnquiry((current) => ({ ...current, email: event.target.value }))}
              disabled={enquiryState === "sending"}
              autoComplete="email"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="enquiry-phone" className={labelClass}>
              PHONE
            </label>
            <input
              id="enquiry-phone"
              type="tel"
              inputMode="tel"
              value={enquiry.phone}
              onChange={(event) => setEnquiry((current) => ({ ...current, phone: event.target.value }))}
              disabled={enquiryState === "sending"}
              autoComplete="tel"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="enquiry-message" className={labelClass}>
              MESSAGE *
            </label>
            <textarea
              id="enquiry-message"
              rows={4}
              value={enquiry.message}
              onChange={(event) => setEnquiry((current) => ({ ...current, message: event.target.value }))}
              disabled={enquiryState === "sending"}
              placeholder="Location, project type, timeline…"
              className={`${inputClass} resize-y`}
            />
          </div>
        </div>

        <div className="hidden" aria-hidden>
          <label htmlFor="enquiry-company">Company</label>
          <input
            id="enquiry-company"
            tabIndex={-1}
            autoComplete="off"
            value={enquiry.company}
            onChange={(event) => setEnquiry((current) => ({ ...current, company: event.target.value }))}
          />
        </div>

        {enquiryError && (
          <p className="mt-4 border border-[#7f3b32]/70 bg-[#2a1512]/70 px-4 py-3 text-sm text-[#e2a79c]" role="alert">
            {enquiryError}
          </p>
        )}
        {enquiryState === "success" && (
          <p className="mt-4 border border-gold/30 bg-gold/[0.06] px-4 py-3 text-sm text-gold" aria-live="polite">
            Thank you. Your enquiry has been sent.
          </p>
        )}

        <button
          type="submit"
          disabled={enquiryState === "sending"}
          className="mt-5 w-full bg-gold px-5 py-3 text-[10px] font-medium tracking-widest2 text-ink transition-colors hover:bg-[#d8b271] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {enquiryState === "sending" ? "SENDING…" : "SEND ENQUIRY"}
        </button>
      </form>

      <p className="text-center text-[9px] leading-relaxed tracking-[0.14em] text-fog/50 mt-4">
        YOUR CONTACT DETAILS ARE USED ONLY TO RESPOND TO YOUR MESSAGE AND ARE VISIBLE TO THE RR
        ASSOCIATES ADMIN TEAM.
      </p>
    </div>
  );
}
