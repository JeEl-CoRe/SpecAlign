export type DemoPresetId = "bakery" | "saas" | "agency";

export interface DemoHtmlPage {
  slug: string;
  title: string;
  url: string;
  html: string;
}

export interface DemoPrototypePack {
  id: DemoPresetId;
  name: string;
  sourceUrl: string;
  description: string;
  pages: DemoHtmlPage[];
}

export const DEMO_PROTOTYPE_PACKS: Record<DemoPresetId, DemoPrototypePack> = {
  bakery: {
    id: "bakery",
    name: "Flour & Ember Bakery (4 Pages)",
    sourceUrl: "https://demo.briefready.local/flour-and-ember",
    description: "Home, Daily Menu, Custom Cakes & Catering, and Austin Locations.",
    pages: [
      {
        slug: "home",
        title: "Home",
        url: "https://demo.briefready.local/flour-and-ember/",
        html: `<!DOCTYPE html>
<html lang="en">
<head><title>Flour & Ember Bakery — Home</title><meta name="theme-color" content="#b45309" /></head>
<body>
  <header>
    <nav>
      <a href="/">Flour & Ember</a>
      <a href="/menu">Daily Menu</a>
      <a href="/catering">Catering</a>
      <a href="/locations">Locations</a>
    </nav>
  </header>
  <main>
    <section class="hero">
      <p class="eyebrow">Austin Artisan Bakery · Two Locations</p>
      <h1>Small-Batch Sourdough & Pastries Baked Every Morning</h1>
      <p>Naturally leavened loaves, brown-butter pastries, and seasonal celebration cakes crafted from organic Texas grains.</p>
      <a href="/catering" class="btn-primary">Request a Custom Cake</a>
      <a href="/menu" class="btn-secondary">Browse Today's Menu</a>
    </section>
    <section class="features">
      <h2>Signature Morning Bakes</h2>
      <div class="cards">
        <article><h3>Country Sourdough Boule</h3><p>36-hour cold-fermented sourdough with a blistered golden crust.</p><span class="price">$9</span></article>
        <article><h3>Brown Butter Cardamom Knot</h3><p>Hand-twisted laminated brioche brushed with orange blossom syrup.</p><span class="price">$5.50</span></article>
        <article><h3>Hill Country Peach Galette</h3><p>Flaky heritage spelt pastry filled with roasted seasonal fruit.</p><span class="price">$6.50</span></article>
      </div>
    </section>
    <section class="cta">
      <h2>Planning a Wedding, Brunch, or Office Gathering?</h2>
      <p>Our pastry kitchen prepares custom tiered cakes and morning pastry boxes delivered fresh across Austin.</p>
      <a href="/catering">Start a Catering Inquiry</a>
    </section>
  </main>
  <footer>
    <p>Open Tue–Sun, 7am–4pm · Follow @flouremberbakery on Instagram</p>
    <a href="/menu">Menu</a>
    <a href="/catering">Catering</a>
    <a href="/locations">Locations</a>
  </footer>
</body>
</html>`,
      },
      {
        slug: "menu",
        title: "Menu",
        url: "https://demo.briefready.local/flour-and-ember/menu",
        html: `<!DOCTYPE html>
<html lang="en">
<head><title>Daily Menu — Flour & Ember Bakery</title></head>
<body>
  <header>
    <nav>
      <a href="/">Flour & Ember</a>
      <a href="/menu">Daily Menu</a>
      <a href="/catering">Catering</a>
      <a href="/locations">Locations</a>
    </nav>
  </header>
  <main>
    <section class="hero">
      <p class="eyebrow">Baked Fresh at 5:00 AM</p>
      <h1>Daily Sourdough & Pastry Menu</h1>
      <p>Menu availability rotates with local Texas harvests. Call ahead for whole loaf holds.</p>
    </section>
    <section class="pricing">
      <h2>Loaves & Morning Pastries</h2>
      <div class="cards">
        <article><h3>Country Sourdough Loaf</h3><p>Organic white & whole wheat flour, sea salt, water.</p><span class="price">$9.00</span></article>
        <article><h3>Seeded Rye & Honey Boule</h3><p>Toasted sesame, flax, sunflower seeds, and wildflower honey.</p><span class="price">$10.50</span></article>
        <article><h3>Almond Twice-Baked Croissant</h3><p>Filled with house-made frangipane and toasted sliced almonds.</p><span class="price">$6.00</span></article>
        <article><h3>Savory Gruyere & Chive Scone</h3><p>Cultured butter buttermilk scone with aged gruyere.</p><span class="price">$5.25</span></article>
      </div>
    </section>
  </main>
  <footer>
    <p>Fresh loaves hit the shelves at 7am sharp · @flouremberbakery</p>
  </footer>
</body>
</html>`,
      },
      {
        slug: "catering",
        title: "Catering",
        url: "https://demo.briefready.local/flour-and-ember/catering",
        html: `<!DOCTYPE html>
<html lang="en">
<head><title>Custom Cakes & Catering — Flour & Ember</title></head>
<body>
  <header>
    <nav>
      <a href="/">Flour & Ember</a>
      <a href="/menu">Daily Menu</a>
      <a href="/catering">Catering</a>
      <a href="/locations">Locations</a>
    </nav>
  </header>
  <main>
    <section class="hero">
      <p class="eyebrow">Celebration Cakes & Pastry Boxes</p>
      <h1>Custom Cake & Catering Inquiry</h1>
      <p>Tell us your event date, guest count, and flavor preferences. Inquiries go directly to orders@flourember.com.</p>
    </section>
    <section class="form">
      <h2>Send Your Event Details</h2>
      <p>We reply within 24 hours with a custom tasting and quote.</p>
      <form>
        <label>Event Date</label><input type="date" name="eventDate" />
        <label>Estimated Guest Count</label><input type="number" name="guests" />
        <label>Flavor Preference & Notes</label><textarea name="flavors"></textarea>
        <button type="submit">Submit Catering Inquiry</button>
      </form>
    </section>
  </main>
  <footer>
    <p>Orders & inquiries: orders@flourember.com · @flouremberbakery</p>
  </footer>
</body>
</html>`,
      },
      {
        slug: "locations",
        title: "Locations",
        url: "https://demo.briefready.local/flour-and-ember/locations",
        html: `<!DOCTYPE html>
<html lang="en">
<head><title>Locations & Hours — Flour & Ember Bakery</title></head>
<body>
  <header>
    <nav>
      <a href="/">Flour & Ember</a>
      <a href="/menu">Daily Menu</a>
      <a href="/catering">Catering</a>
      <a href="/locations">Locations</a>
    </nav>
  </header>
  <main>
    <section class="hero">
      <p class="eyebrow">Visit Us in Austin</p>
      <h1>Two Neighborhood Bakeries</h1>
      <p>Both storefronts are open Tuesday through Sunday, 7:00 AM – 4:00 PM (closed Mondays).</p>
    </section>
    <section class="features">
      <h2>Austin Storefronts</h2>
      <div class="cards">
        <article><h3>South Congress Flagship</h3><p>1824 S Congress Ave, Austin, TX 78704 · Patio seating & espresso bar.</p><span class="badge">Original</span></article>
        <article><h3>East Cesar Chavez Bakehouse</h3><p>2410 E Cesar Chavez St, Austin, TX 78702 · Opening Nov 15 with full cake counter.</p><span class="badge">New Location</span></article>
      </div>
    </section>
  </main>
  <footer>
    <p>Tue–Sun 7am–4pm · Follow @flouremberbakery for daily specials</p>
  </footer>
</body>
</html>`,
      },
    ],
  },

  saas: {
    id: "saas",
    name: "PulseMetrics SaaS (4 Pages)",
    sourceUrl: "https://demo.briefready.local/pulsemetrics",
    description: "Home, Product Features, Pricing Plans, and Request a Demo.",
    pages: [
      {
        slug: "home",
        title: "Home",
        url: "https://demo.briefready.local/pulsemetrics/",
        html: `<!DOCTYPE html>
<html lang="en">
<head><title>PulseMetrics — Real-Time Product Analytics</title><meta name="theme-color" content="#4f46e5" /></head>
<body>
  <header>
    <nav>
      <a href="/">PulseMetrics</a>
      <a href="/features">Features</a>
      <a href="/pricing">Pricing</a>
      <a href="/demo">Request Demo</a>
    </nav>
  </header>
  <main>
    <section class="hero">
      <p class="eyebrow">Real-Time Analytics for Product Teams</p>
      <h1>See Every Funnel Drop-Off Before It Costs You Growth</h1>
      <p>PulseMetrics turns raw product events into crisp cohort dashboards, instant anomaly alerts, and board-ready retention reports in minutes.</p>
      <a href="/demo">Request a Live Demo</a>
      <a href="/pricing">View Pricing</a>
    </section>
    <section class="features">
      <h2>Built for Fast-Moving Startups</h2>
      <div class="cards">
        <article><h3>Zero-SQL Funnel Explorer</h3><p>Click any user journey to inspect conversion rates across devices, plans, and channels.</p></article>
        <article><h3>Instant Slack Anomaly Alerts</h3><p>Know within 60 seconds when checkout conversions dip or error rates spike.</p></article>
        <article><h3>One-Click Investor Snapshots</h3><p>Share clean weekly MRR, retention, and activation links with stakeholders.</p></article>
      </div>
    </section>
    <section class="cta">
      <h2>Launch Instrument-Ready Dashboards in 10 Minutes</h2>
      <p>Drop in one lightweight TypeScript snippet and stream live user insights immediately.</p>
      <a href="/demo">Book Your 15-Min Walkthrough</a>
    </section>
  </main>
  <footer>
    <p>© PulseMetrics Inc. · Built for modern product teams</p>
    <a href="/features">Features</a>
    <a href="/pricing">Pricing</a>
    <a href="/demo">Demo</a>
  </footer>
</body>
</html>`,
      },
      {
        slug: "features",
        title: "Features",
        url: "https://demo.briefready.local/pulsemetrics/features",
        html: `<!DOCTYPE html>
<html lang="en">
<head><title>Features — PulseMetrics</title></head>
<body>
  <header>
    <nav>
      <a href="/">PulseMetrics</a>
      <a href="/features">Features</a>
      <a href="/pricing">Pricing</a>
      <a href="/demo">Request Demo</a>
    </nav>
  </header>
  <main>
    <section class="hero">
      <p class="eyebrow">Platform Capabilities</p>
      <h1>Every Metric Your Team Needs, Zero Warehouse Setup</h1>
      <p>From event capture to retention cohorts, PulseMetrics keeps engineering and product aligned.</p>
    </section>
    <section class="features">
      <h2>Core Modules</h2>
      <div class="cards">
        <article><h3>Live Event Stream</h3><p>Inspect incoming events in real time with schema validation and PII redaction.</p></article>
        <article><h3>Retention Matrices</h3><p>Track Day-1, Day-7, and Day-30 stickiness segmented by feature adoption.</p></article>
        <article><h3>Role-Based Workspaces</h3><p>Give founders, PMs, and growth marketers tailored views without clutter.</p></article>
      </div>
    </section>
  </main>
  <footer><p>© PulseMetrics Inc.</p></footer>
</body>
</html>`,
      },
      {
        slug: "pricing",
        title: "Pricing",
        url: "https://demo.briefready.local/pulsemetrics/pricing",
        html: `<!DOCTYPE html>
<html lang="en">
<head><title>Pricing — PulseMetrics</title></head>
<body>
  <header>
    <nav>
      <a href="/">PulseMetrics</a>
      <a href="/features">Features</a>
      <a href="/pricing">Pricing</a>
      <a href="/demo">Request Demo</a>
    </nav>
  </header>
  <main>
    <section class="hero">
      <p class="eyebrow">Transparent Plans</p>
      <h1>Simple Pricing That Scales With Your Events</h1>
      <p>Start free during beta. Upgrade only when your product traffic grows.</p>
    </section>
    <section class="pricing">
      <h2>Choose Your Plan</h2>
      <div class="cards">
        <article><h3>Starter</h3><p>Up to 100k monthly events, 3 team seats, core funnel dashboards.</p><span class="price">$0/mo</span></article>
        <article><h3>Growth</h3><p>Up to 2M monthly events, unlimited seats, Slack alerts & cohort exports.</p><span class="price">$79/mo</span><span class="badge">Popular</span></article>
        <article><h3>Scale</h3><p>Custom volume, SSO/SAML, dedicated warehouse sync & SLA support.</p><span class="price">$299/mo</span></article>
      </div>
    </section>
  </main>
  <footer><p>© PulseMetrics Inc.</p></footer>
</body>
</html>`,
      },
      {
        slug: "demo",
        title: "Request Demo",
        url: "https://demo.briefready.local/pulsemetrics/demo",
        html: `<!DOCTYPE html>
<html lang="en">
<head><title>Request a Demo — PulseMetrics</title></head>
<body>
  <header>
    <nav>
      <a href="/">PulseMetrics</a>
      <a href="/features">Features</a>
      <a href="/pricing">Pricing</a>
      <a href="/demo">Request Demo</a>
    </nav>
  </header>
  <main>
    <section class="form">
      <h1>Book a 15-Minute Product Walkthrough</h1>
      <p>See PulseMetrics running on live SaaS event data tailored to your stack.</p>
      <form>
        <label>Work Email</label><input type="email" name="email" />
        <label>Company Name</label><input type="text" name="company" />
        <label>Monthly Active Users</label><input type="text" name="mau" />
        <button type="submit">Request Live Demo</button>
      </form>
    </section>
  </main>
  <footer><p>© PulseMetrics Inc.</p></footer>
</body>
</html>`,
      },
    ],
  },

  agency: {
    id: "agency",
    name: "Vance Creative Agency (4 Pages)",
    sourceUrl: "https://demo.briefready.local/vance-creative",
    description: "Home, Services, Case Studies, and Contact.",
    pages: [
      {
        slug: "home",
        title: "Home",
        url: "https://demo.briefready.local/vance-creative/",
        html: `<!DOCTYPE html>
<html lang="en">
<head><title>Vance Creative — Brand & Digital Consulting</title><meta name="theme-color" content="#0f766e" /></head>
<body>
  <header>
    <nav>
      <a href="/">Vance Creative</a>
      <a href="/services">Services</a>
      <a href="/work">Case Studies</a>
      <a href="/contact">Contact</a>
    </nav>
  </header>
  <main>
    <section class="hero">
      <p class="eyebrow">Strategy · Brand · Web</p>
      <h1>Sharp Digital Experiences for B2B Brands</h1>
      <p>We partner with ambitious founders to clarify positioning, redesign flagship websites, and convert enterprise leads.</p>
      <a href="/contact">Start a Project</a>
      <a href="/work">Explore Case Studies</a>
    </section>
    <section class="features">
      <h2>How We Partner</h2>
      <div class="cards">
        <article><h3>Positioning & Messaging</h3><p>Clarify what makes your product unmistakable in crowded categories.</p></article>
        <article><h3>Flagship Web Design</h3><p>Editorial layouts engineered for speed, SEO, and high-intent demos.</p></article>
        <article><h3>Editorial Content Systems</h3><p>Publish case studies and articles effortlessly without engineering bottlenecks.</p></article>
      </div>
    </section>
  </main>
  <footer><p>© Vance Creative Consulting · New York & Remote</p></footer>
</body>
</html>`,
      },
      {
        slug: "services",
        title: "Services",
        url: "https://demo.briefready.local/vance-creative/services",
        html: `<!DOCTYPE html>
<html lang="en">
<head><title>Services — Vance Creative</title></head>
<body>
  <header><nav><a href="/">Vance Creative</a><a href="/services">Services</a><a href="/work">Case Studies</a><a href="/contact">Contact</a></nav></header>
  <main>
    <section class="hero">
      <p class="eyebrow">What We Deliver</p>
      <h1>Focused Sprints, Measurable Outcomes</h1>
      <p>Clear deliverables, transparent timelines, and senior practitioners on every engagement.</p>
    </section>
    <section class="pricing">
      <h2>Engagement Packages</h2>
      <div class="cards">
        <article><h3>Brand Refresh Sprint</h3><p>Visual identity system, messaging hierarchy, and Figma component kit.</p><span class="price">$3,500</span></article>
        <article><h3>5-Page Flagship Website</h3><p>Home, Services, Case Studies, Blog, and Contact built cleanly for conversion.</p><span class="price">$6,500</span><span class="badge">Most Selected</span></article>
      </div>
    </section>
  </main>
  <footer><p>© Vance Creative Consulting</p></footer>
</body>
</html>`,
      },
      {
        slug: "work",
        title: "Case Studies",
        url: "https://demo.briefready.local/vance-creative/work",
        html: `<!DOCTYPE html>
<html lang="en">
<head><title>Case Studies — Vance Creative</title></head>
<body>
  <header><nav><a href="/">Vance Creative</a><a href="/services">Services</a><a href="/work">Case Studies</a><a href="/contact">Contact</a></nav></header>
  <main>
    <section class="hero">
      <p class="eyebrow">Selected Work</p>
      <h1>Recent Client Transformations</h1>
      <p>Real launches with verified lift in qualified inbound pipeline.</p>
    </section>
    <section class="features">
      <h2>Featured Launches</h2>
      <div class="cards">
        <article><h3>Kestrel Cloud</h3><p>Redesigned developer marketing site — +48% qualified demo bookings in 60 days.</p><span class="badge">B2B SaaS</span></article>
        <article><h3>Northstar Logistics</h3><p>Unified 3 regional portals into one streamlined 5-page corporate web presence.</p><span class="badge">Logistics</span></article>
      </div>
    </section>
  </main>
  <footer><p>© Vance Creative Consulting</p></footer>
</body>
</html>`,
      },
      {
        slug: "contact",
        title: "Contact",
        url: "https://demo.briefready.local/vance-creative/contact",
        html: `<!DOCTYPE html>
<html lang="en">
<head><title>Contact — Vance Creative</title></head>
<body>
  <header><nav><a href="/">Vance Creative</a><a href="/services">Services</a><a href="/work">Case Studies</a><a href="/contact">Contact</a></nav></header>
  <main>
    <section class="form">
      <h1>Tell Us About Your Next Launch</h1>
      <p>Share your goals and timeline — we reply within one business day.</p>
      <form>
        <label>Your Name</label><input type="text" name="name" />
        <label>Work Email</label><input type="email" name="email" />
        <label>Project Summary</label><textarea name="summary"></textarea>
        <button type="submit">Send Inquiry</button>
      </form>
    </section>
  </main>
  <footer><p>© Vance Creative Consulting</p></footer>
</body>
</html>`,
      },
    ],
  },
};

export function inferDemoPreset(projectName: string, rawRequest: string): DemoPresetId {
  const haystack = `${projectName} ${rawRequest}`.toLowerCase();
  if (/\b(bakery|cake|sourdough|pastry|cafe|coffee|menu|catering|restaurant)\b/.test(haystack)) {
    return "bakery";
  }
  if (/\b(agency|consulting|case studies|portfolio|studio)\b/.test(haystack)) {
    return "agency";
  }
  return "saas";
}
