export interface PortfolioProject {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  category: string;
  year: string;
  role: string;
  summary: string;
  highlights: string[];
  tech: string[];
  metrics: { label: string; value: string }[];
  accentColor: string;
  /** Scroll progress center (0..1) where the bullet passes this target */
  scrollAt: number;
  /** Distance marker along the firing range (X coordinate in 3D space) */
  rangeX: number;
  /** Slight horizontal offset (Z coordinate in 3D space) for weaving bullet cam */
  offsetZ: number;
  /** Slight vertical offset (Y coordinate in 3D space) */
  offsetY: number;
  /** Which side of the viewport the overlay card slides in from */
  cardSide: "left" | "right";
  liveUrl: string;
  repoUrl: string;
}

export const OWNER_PROFILE = {
  name: "YOUR NAME",
  handle: "YOUR.HANDLE",
  role: "Creative Developer & Designer",
  tagline: "Precision-crafted digital products, interactive web experiences, and scalable engineering.",
  location: "City, Country",
  availability: "Available for freelance & full-time roles",
  email: "hello@yourdomain.com",
  github: "https://github.com/yourusername",
  linkedin: "https://linkedin.com/in/yourusername",
  x: "https://x.com/yourusername",
  bio: "Replace this bio in src/data/projects.ts with your own story. I specialize in turning ambitious ideas into sharp, fast, memorable web applications—combining clean architecture with motion and visual craft.",
  stats: [
    { label: "Years Experience", value: "04+" },
    { label: "Projects Shipped", value: "24+" },
    { label: "Client Satisfaction", value: "100%" },
  ],
};

export const BULLSEYE_SCROLL = 0.96;
export const BULLSEYE_X = 138;

export const PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    id: "target-01",
    index: "01",
    title: "Project Placeholder One",
    subtitle: "Interactive Web Platform",
    category: "Web App",
    year: "2026",
    role: "Lead Frontend Engineer",
    summary:
      "Placeholder description for your first featured project. Swap this copy with the problem you solved, the product experience you designed, and the measurable impact it achieved.",
    highlights: [
      "Real-time interactive dashboard with sub-100ms state updates",
      "Custom design system built with accessible Tailwind primitives",
      "End-to-end TypeScript architecture with automated CI checks",
    ],
    tech: ["Next.js", "TypeScript", "Tailwind CSS", "PostgreSQL"],
    metrics: [
      { label: "Performance", value: "99/100" },
      { label: "Users", value: "12K+" },
    ],
    accentColor: "#f59e0b",
    scrollAt: 0.30,
    rangeX: 34,
    offsetZ: -1.15,
    offsetY: 1.75,
    cardSide: "right",
    liveUrl: "https://example.com",
    repoUrl: "https://github.com/yourusername/project-one",
  },
  {
    id: "target-02",
    index: "02",
    title: "Project Placeholder Two",
    subtitle: "3D Product Showcase",
    category: "Creative Dev",
    year: "2025",
    role: "Creative Developer",
    summary:
      "Placeholder description for a motion-driven or 3D web experience. Highlight how you blended storytelling, WebGL performance, and responsive UX across desktop and mobile.",
    highlights: [
      "Scroll-choreographed 3D camera transitions running at 60 FPS",
      "Procedural materials and lighting with lightweight bundle footprint",
      "Adaptive quality scaling for smooth playback on mobile devices",
    ],
    tech: ["Three.js", "React", "GLSL", "Framer Motion"],
    metrics: [
      { label: "Frame Rate", value: "60 FPS" },
      { label: "Engagement", value: "3.4x" },
    ],
    accentColor: "#38bdf8",
    scrollAt: 0.41,
    rangeX: 52,
    offsetZ: 1.25,
    offsetY: 1.32,
    cardSide: "left",
    liveUrl: "https://example.com",
    repoUrl: "https://github.com/yourusername/project-two",
  },
  {
    id: "target-03",
    index: "03",
    title: "Project Placeholder Three",
    subtitle: "AI Workflow Studio",
    category: "SaaS Product",
    year: "2025",
    role: "Full-Stack Developer",
    summary:
      "Placeholder description for a SaaS tool or AI-powered application. Explain the user workflow, backend APIs, caching strategy, and how the interface kept complex tasks effortless.",
    highlights: [
      "Streaming API responses with optimistic UI updates",
      "Role-based auth, usage metering, and webhook integrations",
      "Clean keyboard-first command palette for power users",
    ],
    tech: ["Next.js", "Node.js", "Redis", "OpenAI API"],
    metrics: [
      { label: "Time Saved", value: "68%" },
      { label: "Latency", value: "140ms" },
    ],
    accentColor: "#fb7185",
    scrollAt: 0.52,
    rangeX: 70,
    offsetZ: -1.35,
    offsetY: 1.68,
    cardSide: "right",
    liveUrl: "https://example.com",
    repoUrl: "https://github.com/yourusername/project-three",
  },
  {
    id: "target-04",
    index: "04",
    title: "Project Placeholder Four",
    subtitle: "Mobile-First Commerce",
    category: "E-Commerce",
    year: "2024",
    role: "Frontend Architect",
    summary:
      "Placeholder description for an e-commerce storefront or brand launch site. Emphasize conversion optimization, crisp imagery, instant filtering, and seamless checkout UX.",
    highlights: [
      "Instant edge-cached product pages with zero layout shift",
      "Custom slide-over cart and multi-currency pricing support",
      "Integrated headless CMS for rapid campaign launches",
    ],
    tech: ["Next.js", "Stripe", "Sanity", "Tailwind CSS"],
    metrics: [
      { label: "Conversion", value: "+29%" },
      { label: "LCP", value: "0.9s" },
    ],
    accentColor: "#a78bfa",
    scrollAt: 0.63,
    rangeX: 88,
    offsetZ: 1.15,
    offsetY: 1.88,
    cardSide: "left",
    liveUrl: "https://example.com",
    repoUrl: "https://github.com/yourusername/project-four",
  },
  {
    id: "target-05",
    index: "05",
    title: "Project Placeholder Five",
    subtitle: "Realtime Collaboration App",
    category: "Systems",
    year: "2024",
    role: "Software Engineer",
    summary:
      "Placeholder description for a real-time multiplayer, chat, or analytics tool. Describe the WebSocket architecture, conflict resolution, and reliability under heavy load.",
    highlights: [
      "Multi-user presence cursors and live document sync",
      "Graceful offline queueing with automatic reconnection",
      "Comprehensive telemetry and error monitoring pipeline",
    ],
    tech: ["TypeScript", "WebSockets", "Prisma", "Docker"],
    metrics: [
      { label: "Uptime", value: "99.98%" },
      { label: "Concurrent", value: "5K+" },
    ],
    accentColor: "#34d399",
    scrollAt: 0.74,
    rangeX: 106,
    offsetZ: -1.1,
    offsetY: 1.38,
    cardSide: "right",
    liveUrl: "https://example.com",
    repoUrl: "https://github.com/yourusername/project-five",
  },
  {
    id: "target-06",
    index: "06",
    title: "Project Placeholder Six",
    subtitle: "Design System & UI Kit",
    category: "Open Source",
    year: "2024",
    role: "Creator & Maintainer",
    summary:
      "Placeholder description for an open-source library, CLI tool, or design system. Showcase adoption, documentation quality, theming flexibility, and developer experience.",
    highlights: [
      "40+ accessible, composable React components with zero bloat",
      "Interactive documentation site with live code playgrounds",
      "Strict semantic versioning and automated visual regression tests",
    ],
    tech: ["React", "TypeScript", "Storybook", "Rollup"],
    metrics: [
      { label: "Components", value: "42+" },
      { label: "Stars", value: "1.8K" },
    ],
    accentColor: "#f97316",
    scrollAt: 0.85,
    rangeX: 122,
    offsetZ: 0.9,
    offsetY: 1.65,
    cardSide: "left",
    liveUrl: "https://example.com",
    repoUrl: "https://github.com/yourusername/project-six",
  },
];
