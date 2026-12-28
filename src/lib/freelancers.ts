export interface FreelancerProfile {
  id: string;
  name: string;
  role: string;
  bio: string;
  skills: string[];
  hourlyBand: string;
  availability: string;
  avatarInitials: string;
  accentColor: "emerald" | "indigo" | "amber" | "sky" | "rose" | "violet";
  responseTime: string;
  completedProjects: number;
}

export const FREELANCERS: FreelancerProfile[] = [
  {
    id: "fl-maya",
    name: "Maya Lin",
    role: "Senior Product & Web Designer",
    bio: "Specializes in conversion-focused SaaS websites, component design systems, and crisp accessible interfaces built directly in Next.js and Tailwind.",
    skills: ["SaaS Websites", "Design Systems", "Tailwind UI", "Accessibility", "Landing Pages"],
    hourlyBand: "$85–$110/hr",
    availability: "Available this week",
    avatarInitials: "ML",
    accentColor: "emerald",
    responseTime: "< 2 hrs",
    completedProjects: 48,
  },
  {
    id: "fl-arjun",
    name: "Arjun Mehta",
    role: "Full-Stack Next.js Engineer",
    bio: "Builds fast full-stack web apps, client portals, dashboards, and Stripe-powered storefronts with clean TypeScript architecture.",
    skills: ["Next.js", "TypeScript", "Dashboards", "Auth & APIs", "E-Commerce"],
    hourlyBand: "$95–$125/hr",
    availability: "Available now",
    avatarInitials: "AM",
    accentColor: "indigo",
    responseTime: "< 1 hr",
    completedProjects: 62,
  },
  {
    id: "fl-sofia",
    name: "Sofia Alvarez",
    role: "Brand & Conversion Frontend Dev",
    bio: "Turns rough founder notes into sharp marketing sites, interactive prototypes, and SEO-ready multi-page web experiences.",
    skills: ["Marketing Sites", "Prototyping", "Copy Structure", "SEO", "Animations"],
    hourlyBand: "$75–$100/hr",
    availability: "Available next week",
    avatarInitials: "SA",
    accentColor: "amber",
    responseTime: "< 3 hrs",
    completedProjects: 39,
  },
  {
    id: "fl-devon",
    name: "Devon Brooks",
    role: "Web App & Booking Systems Builder",
    bio: "Crafts reliable booking portals, scheduling workflows, and mobile-first customer apps for clinics, studios, and service businesses.",
    skills: ["Booking Flows", "Web Apps", "Client Portals", "Mobile-First", "Forms"],
    hourlyBand: "$90–$120/hr",
    availability: "2 slots open",
    avatarInitials: "DB",
    accentColor: "sky",
    responseTime: "< 2 hrs",
    completedProjects: 51,
  },
  {
    id: "fl-hana",
    name: "Hana Sato",
    role: "UI/UX & Interactive Prototype Specialist",
    bio: "Focuses on rapid visual prototyping, refined typography, portfolio showcases, and collaborative design-to-code handoffs.",
    skills: ["UI/UX", "Interactive Prototypes", "Portfolios", "Visual Polish", "Responsive"],
    hourlyBand: "$80–$105/hr",
    availability: "Available now",
    avatarInitials: "HS",
    accentColor: "rose",
    responseTime: "< 1 hr",
    completedProjects: 44,
  },
  {
    id: "fl-lucas",
    name: "Lucas Grant",
    role: "Local Business & Retail Web Specialist",
    bio: "Helps bakeries, cafes, studios, and independent shops launch clean websites with menus, inquiry forms, maps, and easy content updates.",
    skills: ["Local Business", "Menus & Catalogs", "CMS Setup", "Performance", "Lead Forms"],
    hourlyBand: "$65–$90/hr",
    availability: "Available this week",
    avatarInitials: "LG",
    accentColor: "violet",
    responseTime: "< 4 hrs",
    completedProjects: 73,
  },
];

export function getFreelancerById(id: string): FreelancerProfile | undefined {
  return FREELANCERS.find((f) => f.id === id);
}
