"use client";

const FOCUS = [
  "Practical site execution",
  "Structural coordination",
  "Finishing quality",
  "Client functional requirements",
  "Durable and practical construction",
  "Professional finishing",
];

export default function About({ intro }: { intro?: string }) {
  return (
    <section id="about" className="relative py-24 px-6 blueprint-grid">
      <div className="max-w-7xl mx-auto grid md:grid-cols-12 gap-10 md:gap-16 items-start">
        <div className="md:col-span-5">
          <p className="text-gold text-[11px] tracking-widest2 mb-5">ABOUT RR ASSOCIATES</p>
          <h2 className="font-display text-4xl md:text-5xl leading-tight text-cream">
            Experience that translates into execution.
          </h2>
          <div className="mt-8 h-px w-24 bg-gold/60" />
        </div>
        <div className="md:col-span-7">
          <p className="text-fog text-base md:text-lg leading-relaxed max-w-2xl">
            {intro ||
              "RR ASSOCIATES is a construction and interior firm led by Rajesh Raju, with more than 9 years of experience in the construction field and 30+ completed projects including residential buildings, apartments and hospitals."}
          </p>
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FOCUS.map((f) => (
              <div key={f} className="border border-line/70 bg-coal/60 px-5 py-4">
                <span className="block w-8 h-px bg-gold mb-3" />
                <p className="text-cream text-sm">{f}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
