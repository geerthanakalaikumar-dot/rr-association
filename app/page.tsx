import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import Stats from "@/components/Stats";
import About from "@/components/About";
import Services from "@/components/Services";
import Projects from "@/components/Projects";
import Process from "@/components/Process";
import Founder from "@/components/Founder";
import WhyUs from "@/components/WhyUs";
import { Experience, Approach, CTA } from "@/components/CompanySections";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";
import CursorGlow from "@/components/CursorGlow";
import VisitorTracker from "@/components/VisitorTracker";
import { fetchPublicSiteSettings } from "@/lib/supabase/siteSettings";

export default async function Home() {
  const settings = await fetchPublicSiteSettings();

  return (
    <main>
      <CursorGlow />
      <VisitorTracker />
      <Navbar />
      <Hero settings={settings} />
      <Stats />
      <About intro={settings.about_intro} />
      <Services />
      <Projects />
      <Experience />
      <Approach />
      <CTA />
      <Process />
      <Founder />
      <WhyUs />
      <Contact settings={settings} />
      <Footer settings={settings} />
    </main>
  );
}
