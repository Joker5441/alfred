/**
 * The six starting workspaces. Organisation names are illustrative labels only:
 * nothing here implies real employment, affiliation or real records.
 */
import type { Contact, Project } from "@/core/types";
import type { SeedContext } from "./context";

export function seedProjects(c: SeedContext): Project[] {
  const created = c.at(-120, "09:00");
  return [
    {
      id: "hmrc",
      name: "HMRC — Digital Correspondence",
      shortName: "HMRC",
      tagline: "Business Analyst · moving paper post into digital workflows",
      description:
        "Fictional placeholder: Shalin is the lead business analyst on the Alpha phase of a programme that turns inbound paper correspondence into digital work items: scanned, classified and routed to the right caseworkers.",
      category: "professional",
      workspace: "professional",
      color: "blue",
      icon: "landmark",
      status: "active",
      professional: true,
      builtIn: true,
      createdAt: created,
      details: {
        role: "Business Analyst (contract)",
        client: "HMRC (illustrative label)",
        phase: "Alpha",
        health: "on_track",
        startDate: c.d(-120),
        endDate: c.d(150),
        summary:
          "Mapping how paper post becomes digital work, and defining requirements for scanning, classification and routing. The requirements baseline is the current focus.",
        objectives: [
          "Digitise inbound paper correspondence at the point of receipt",
          "Route scanned items to the right caseworker queue automatically",
          "Reduce average handling time for correspondence by 30%",
          "Retire two legacy scanning workflows",
        ],
        keyFacts: [
          { label: "Phase", value: "Alpha" },
          { label: "Pilot sites", value: "2 (illustrative)" },
          { label: "Weekly volume", value: "~38k items (illustrative)" },
          { label: "Way of working", value: "Agile, 2-week sprints" },
        ],
      },
    },
    {
      id: "nuclear",
      name: "UK Nuclear Agency — Process Improvement",
      shortName: "UK Nuclear Agency",
      tagline: "Business Analyst · procurement & approvals improvement",
      description:
        "Placeholder scenario: the real employer and work are unknown. A generic business-process improvement engagement focused on purchase approvals and supplier onboarding. Ordinary administrative content only.",
      category: "professional",
      workspace: "professional",
      color: "aqua",
      icon: "workflow",
      status: "active",
      professional: true,
      builtIn: true,
      createdAt: created,
      details: {
        role: "Business Analyst (contract, placeholder)",
        client: "UK Nuclear Agency (placeholder label)",
        phase: "Analysis",
        health: "at_risk",
        startDate: c.d(-60),
        endDate: c.d(90),
        summary:
          "Analysing the procure-to-pay process to cut approval times and simplify supplier onboarding. The pain-point report is at risk while finance data access is pending.",
        objectives: [
          "Map the procure-to-pay process end to end",
          "Cut purchase-order approval time from 12 to 5 working days",
          "Simplify supplier onboarding forms",
          "Recommend workflow tooling with a business case",
        ],
        keyFacts: [
          { label: "Phase", value: "Analysis" },
          { label: "Teams interviewed", value: "3" },
          { label: "Pain points logged", value: "27" },
          { label: "Sponsor", value: "Head of Business Change" },
        ],
      },
    },
    {
      id: "lvd",
      name: "London Visual Diary",
      shortName: "London Visual Diary",
      tagline: "Photography business · portraits & London street stories",
      description:
        "Shalin's photography business: portrait sessions and street portraits of Londoners, shared through Instagram and the London Visual Diary website. All figures in this workspace are demonstration data.",
      category: "business",
      workspace: "photography",
      color: "orange",
      icon: "camera",
      status: "active",
      professional: false,
      builtIn: true,
      createdAt: created,
    },
    {
      id: "airbnb",
      name: "Airbnb — The Larkspur Flat",
      shortName: "Airbnb",
      tagline: "Short-let management · one-bed flat, Islington (fictional)",
      description:
        "Running a fictional short-let flat: bookings, cleaning turnovers, maintenance and pricing. Nothing here is connected to a real Airbnb account.",
      category: "property",
      workspace: "rental",
      color: "magenta",
      icon: "bed",
      status: "active",
      professional: false,
      builtIn: true,
      createdAt: created,
    },
    {
      id: "flat-sale",
      name: "Flat Sale — Whitlock House",
      shortName: "Flat Sale",
      tagline: "Selling Flat 7, Whitlock House · enquiries stage",
      description:
        "The fictional sale of Flat 7, Whitlock House, Fennick Row, London SE15. Offer accepted at £465,000; currently answering the buyer's solicitor's enquiries.",
      category: "property",
      workspace: "property-sale",
      color: "violet",
      icon: "house",
      status: "active",
      professional: false,
      builtIn: true,
      createdAt: c.at(-80, "09:00"),
      details: {
        keyFacts: [
          { label: "Agreed price", value: "£465,000" },
          { label: "Buyers", value: "James & Nadia Holloway (fictional)" },
          { label: "Asking price", value: "£475,000" },
          { label: "Tenure", value: "Leasehold" },
        ],
      },
    },
    {
      id: "personal",
      name: "Personal & New Projects",
      shortName: "Personal",
      tagline: "Life admin, ideas and the new-project builder",
      description:
        "Personal admin, ideas worth exploring, and the place to create new workspaces. New projects created here get their own workspace in the sidebar.",
      category: "personal",
      workspace: "personal",
      color: "yellow",
      icon: "sparkles",
      status: "active",
      professional: false,
      builtIn: true,
      createdAt: created,
    },
  ];
}

const ex = (local: string, domain: string) => `${local}@${domain}.example`;

export function seedContacts(): Contact[] {
  return [
    // HMRC programme (fictional people)
    { id: "c-priya", name: "Priya Shah", role: "Programme Manager", organisation: "Digital Correspondence Programme", email: ex("priya.shah", "hmrc-programme"), projectIds: ["hmrc"], kind: "stakeholder" },
    { id: "c-tom", name: "Tom Whitfield", role: "Operations Lead, Correspondence Centre", organisation: "Digital Correspondence Programme", email: ex("tom.whitfield", "hmrc-programme"), projectIds: ["hmrc"], kind: "stakeholder" },
    { id: "c-grace", name: "Grace Adeyemi", role: "Product Owner", organisation: "Digital Correspondence Programme", email: ex("grace.adeyemi", "hmrc-programme"), projectIds: ["hmrc"], kind: "stakeholder" },
    { id: "c-daniel", name: "Daniel Hughes", role: "Solution Architect", organisation: "Digital Correspondence Programme", email: ex("daniel.hughes", "hmrc-programme"), projectIds: ["hmrc"], kind: "stakeholder" },
    { id: "c-leah", name: "Leah Morgan", role: "Service Designer", organisation: "Digital Correspondence Programme", email: ex("leah.morgan", "hmrc-programme"), projectIds: ["hmrc"], kind: "stakeholder" },
    { id: "c-raj", name: "Raj Malhotra", role: "Data Protection Lead", organisation: "Digital Correspondence Programme", email: ex("raj.malhotra", "hmrc-programme"), projectIds: ["hmrc"], kind: "stakeholder" },
    // UK Nuclear Agency placeholder engagement (fictional people)
    { id: "c-helen", name: "Helen Carter", role: "Head of Business Change", organisation: "Process Improvement Programme", email: ex("helen.carter", "ukna-programme"), projectIds: ["nuclear"], kind: "stakeholder" },
    { id: "c-marcus", name: "Marcus Bell", role: "Procurement Lead", organisation: "Process Improvement Programme", email: ex("marcus.bell", "ukna-programme"), projectIds: ["nuclear"], kind: "stakeholder" },
    { id: "c-aisha", name: "Aisha Rahman", role: "Finance Business Partner", organisation: "Process Improvement Programme", email: ex("aisha.rahman", "ukna-programme"), projectIds: ["nuclear"], kind: "stakeholder" },
    { id: "c-owen", name: "Owen Price", role: "IT Business Relationship Manager", organisation: "Process Improvement Programme", email: ex("owen.price", "ukna-programme"), projectIds: ["nuclear"], kind: "stakeholder" },
    { id: "c-claire", name: "Claire Dunmore", role: "PMO Analyst", organisation: "Process Improvement Programme", email: ex("claire.dunmore", "ukna-programme"), projectIds: ["nuclear"], kind: "stakeholder" },
    // London Visual Diary clients (fictional)
    { id: "c-amelia", name: "Amelia Clarke", role: "Ceramicist, launching a studio", organisation: "Enquiry", email: "amelia.clarke@example.com", projectIds: ["lvd"], kind: "client" },
    { id: "c-jonah", name: "Jonah Reyes & Mei Lin", role: "Couple", organisation: "Enquiry", email: "jonah.reyes@example.com", projectIds: ["lvd"], kind: "client" },
    { id: "c-amara", name: "Amara Okafor", role: "Portrait client", organisation: "Client", email: "amara.okafor@example.com", projectIds: ["lvd"], kind: "client" },
    { id: "c-kwame", name: "Kwame Mensah", role: "Street portrait walk client", organisation: "Client", email: "kwame.mensah@example.com", projectIds: ["lvd"], kind: "client" },
    { id: "c-olivia", name: "Olivia Bennett", role: "Headshots enquiry", organisation: "Enquiry", email: "olivia.bennett@example.com", projectIds: ["lvd"], kind: "client" },
    { id: "c-sam", name: "Sam Ortiz", role: "Founder", organisation: "The Harbour Collective (fictional)", email: "sam@harbour-collective.example", projectIds: ["lvd"], kind: "client" },
    { id: "c-ethan", name: "Ethan & Sofia Marsh", role: "Engagement shoot clients", organisation: "Client", email: "ethan.marsh@example.com", projectIds: ["lvd"], kind: "client" },
    { id: "c-rebecca", name: "Rebecca Lowe", role: "Family session client", organisation: "Client", email: "rebecca.lowe@example.com", projectIds: ["lvd"], kind: "client" },
    // Airbnb (fictional)
    { id: "c-maria", name: "Maria Lopes", role: "Cleaner", organisation: "BrightNest Cleaning (fictional)", phone: "07700 900412", projectIds: ["airbnb"], kind: "supplier", notes: "Usual turnover window 11:30–14:00." },
    { id: "c-dev", name: "Dev Sharma", role: "Handyman", organisation: "FixRight Handyman (fictional)", phone: "07700 900738", projectIds: ["airbnb"], kind: "supplier" },
    { id: "c-elena", name: "Elena & Marco Rossi", role: "Current guests", organisation: "Airbnb guest (demo)", projectIds: ["airbnb"], kind: "guest" },
    { id: "c-lukas", name: "Lukas Becker", role: "Next guest", organisation: "Airbnb guest (demo)", projectIds: ["airbnb"], kind: "guest" },
    // Flat sale (fictional)
    { id: "c-hannah", name: "Hannah Reid", role: "Sales negotiator (estate agent)", organisation: "Marlow & Finch Estate Agents (fictional)", email: ex("hannah.reid", "marlowfinch"), phone: "07700 900215", projectIds: ["flat-sale"], kind: "professional" },
    { id: "c-oliver", name: "Oliver Brennan", role: "Conveyancing solicitor (yours)", organisation: "Brennan Clarke LLP (fictional)", email: ex("oliver.brennan", "brennanclarke"), projectIds: ["flat-sale"], kind: "professional" },
    { id: "c-fiona", name: "Fiona Ashworth", role: "Buyer's solicitor", organisation: "Ashworth Legal (fictional)", email: ex("fiona", "ashworthlegal"), projectIds: ["flat-sale"], kind: "professional" },
    { id: "c-crestway", name: "Gemma Ford", role: "Leasehold team", organisation: "Crestway Property Management (fictional)", email: ex("leasehold", "crestway"), projectIds: ["flat-sale"], kind: "professional" },
    { id: "c-holloways", name: "James & Nadia Holloway", role: "Buyers", organisation: "Buyers (fictional)", projectIds: ["flat-sale"], kind: "personal" },
  ];
}
