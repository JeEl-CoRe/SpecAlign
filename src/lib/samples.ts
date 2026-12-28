export interface SampleClientRequest {
  id: string;
  label: string;
  badge: string;
  clientName: string;
  recommendedFreelancerId: string;
  summary: string;
  rawRequest: string;
}

export const SAMPLE_CLIENT_REQUESTS: SampleClientRequest[] = [
  {
    id: "sample-vague-saas",
    label: "Vague SaaS Website",
    badge: "High Ambiguity",
    clientName: "Priya Nair (Founder, PulseMetrics)",
    recommendedFreelancerId: "fl-maya",
    summary: "Packed with vague phrases ('modern', 'quickly', 'make it pop') and missing scope details.",
    rawRequest: `Hi Maya! We need a modern website for our new analytics startup PulseMetrics built quickly. It should look super clean, professional, and user-friendly, and really make our product pop compared to competitors.

We definitely want a hero section, pricing section, and a way for people to request a demo. Also add standard SaaS features and some cool animations. We want to launch ASAP because our investors are asking for a link. Let us know when you can start!`,
  },
  {
    id: "sample-contradiction-agency",
    label: "Contradictory Agency Brief",
    badge: "Contradiction Trap",
    clientName: "Marcus Vance (Vance Creative)",
    recommendedFreelancerId: "fl-arjun",
    summary: "Conflicting page count (one-page vs five separate pages) and mismatched scope vs budget.",
    rawRequest: `Hey Arjun, we want a very simple one-page website for our consulting agency so visitors don't have to click around. Keep it lightweight and strictly under a $600 budget.

Make sure you build five separate pages — Home, Services, Case Studies, Blog, and Contact — plus a full CMS so our marketing team can publish articles, and a secure client login portal with invoice downloads. We need everything live by next Friday, though we haven't finalized our logo or written any of the website copy yet.`,
  },
  {
    id: "sample-bakery-grounded",
    label: "Artisan Bakery & Catering",
    badge: "Partially Grounded",
    clientName: "Elena Rossi (Flour & Ember Bakery)",
    recommendedFreelancerId: "fl-lucas",
    summary: "Clear deliverables and deadline, with a few targeted missing decisions to confirm.",
    rawRequest: `Hello Lucas! We're opening our second bakery location in Austin and need a new website live before November 15.

Confirmed things we need:
1. A Home page showcasing our daily sourdough and pastry menu with prices.
2. A Custom Cake & Catering Inquiry form that collects event date, guest count, flavor preference, and emails the submission to orders@flourember.com.
3. A Locations & Hours page with both Austin store addresses, opening hours (Tue-Sun 7am-4pm), and an embedded Google Map.
4. Links to our Instagram (@flouremberbakery) in the header and footer.

We're still not sure whether customers should pay a deposit online for custom cakes or just submit the inquiry first. Also let us know if we need to send high-res photos or if you'll help source them.`,
  },
];

export const SAMPLE_DEMO_PROTOTYPE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Flour & Ember Bakery — Prototype</title>
</head>
<body>
  <header>
    <nav>
      <a href="#home">Flour & Ember</a>
      <a href="#menu">Menu</a>
      <a href="#catering">Catering</a>
      <a href="#locations">Locations</a>
    </nav>
  </header>
  <main>
    <section id="hero">
      <h1>Small-Batch Sourdough & Pastries in Austin</h1>
      <p>Baked fresh every morning from organic Texas grains. Now serving two Austin neighborhoods.</p>
      <a href="#catering">Request Custom Cake</a>
    </section>
    <section id="menu">
      <h2>Daily Bakery Menu</h2>
      <div>
        <h3>Country Sourdough Loaf — $9</h3>
        <p>36-hour naturally leavened boule with crisp caramelized crust.</p>
      </div>
      <div>
        <h3>Brown Butter Cardamom Knot — $5.50</h3>
        <p>Hand-twisted laminated brioche brushed with citrus syrup.</p>
      </div>
      <div>
        <h3>Seasonal Fruit Galette — $6.50</h3>
        <p>Flaky spelt crust filled with roasted Hill Country peaches.</p>
      </div>
    </section>
    <section id="catering">
      <h2>Custom Cakes & Catering Inquiry</h2>
      <p>Tell us your event date, guest count, and flavor notes. Submissions go directly to orders@flourember.com.</p>
      <button>Send Catering Inquiry</button>
    </section>
  </main>
  <footer>
    <p>Open Tue–Sun, 7am–4pm · Follow @flouremberbakery on Instagram</p>
  </footer>
</body>
</html>`;
