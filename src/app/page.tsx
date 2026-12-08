import { Contact } from "@/components/marketing/Contact";
import { Deployments } from "@/components/marketing/Deployments";
import { Hero } from "@/components/marketing/Hero";
import { HowItWorks } from "@/components/marketing/HowItWorks";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { Testimonials } from "@/components/marketing/Testimonials";
import { ContactProvider } from "@/components/marketing/ContactContext";
import { getSiteContact } from "@/content/contact";

export const revalidate = 60;

export default async function HomePage() {
  const contact = await getSiteContact();
  return (
    <ContactProvider value={contact}>
      <SiteHeader />
      <main id="top">
        <Hero />
        <HowItWorks />
        <Deployments />
        <Contact />
        <Testimonials />
      </main>
      <SiteFooter contact={contact} />
    </ContactProvider>
  );
}
