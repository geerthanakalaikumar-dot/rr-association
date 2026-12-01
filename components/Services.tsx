"use client";

const SERVICES = [
  { n: "01", title: "Building Construction", desc: "End-to-end structural delivery from foundation to handover." },
  { n: "02", title: "Residential Projects", desc: "Practical, durable homes designed around client needs." },
  { n: "03", title: "Apartment Projects", desc: "Multi-unit developments with coordinated structure and services." },
  { n: "04", title: "Hospital & Healthcare", desc: "Larger-scale facilities with functional planning and finishing." },
  { n: "05", title: "Interior Works", desc: "Professional interior fit-outs with coordinated detailing." },
  { n: "06", title: "Renovation & Upgrading", desc: "Structural and aesthetic upgrades for existing buildings." },
];

export default function Services() {
  return (
    <section id="services" className="relative py-24 px-6 blueprint-grid">
      <div className="max-w-7xl mx-auto">
        <div className="max-w-3xl mb-14">
          <p className="text-gold text-[11px] tracking-widest2 mb-5">CAPABILITIES</p>
          <h2 className="font-display text-4xl md:text-5xl leading-tight text-cream">
            What we build, <span className="text-fog">from ground to glow.</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {SERVICES.map((s) => (
            <a
              key={s.n}
              href="#contact"
              className="group relative border border-line/70 bg-coal/60 p-6 md:p-8 transition-all duration-500 hover:border-gold/40 hover:-translate-y-1"
            >
              <div className="flex items-start justify-between gap-6">
                <span className="font-display text-gold/70 text-2xl group-hover:text-gold transition-colors">{s.n}</span>
                <span className="text-gold opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-500">→</span>
              </div>
              <h3 className="font-display text-2xl md:text-3xl mt-6 text-cream">{s.title}</h3>
              <p className="text-fog text-sm leading-relaxed mt-4 max-w-md">{s.desc}</p>
              <div className="mt-8 h-px w-12 bg-gold/40 group-hover:w-20 transition-all duration-500" />
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
