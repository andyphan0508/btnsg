import PageHero from "../components/PageHero.jsx";
import Contact from "../components/Contact.jsx";
import CustomBlocks from "../components/CustomBlocks.jsx";
import { content } from "../lib/siteContent.js";

export default function ContactPage() {
  const { contactPage } = content;

  return (
    <>
      <PageHero
        title={contactPage.pageTitle}
        lead={contactPage.pageLead}
        image={contactPage.pageImage}
        theme={contactPage.pageHeroTheme}
      />
      <main>
        <Contact />
        <CustomBlocks page="contact" />
      </main>
    </>
  );
}
