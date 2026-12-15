import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Box,
  ClipboardList,
  Columns3,
  FolderKanban,
  GitBranch,
  Layers3,
  LineChart,
  ListChecks,
  Users,
  Sparkles,
  Zap,
} from "lucide-react";
import { Brand, BrandMark } from "@/components/brand";
import { LandingEffects } from "@/components/landing-effects";
import { LandingMobileMenu } from "@/components/landing-mobile-menu";
import { Button } from "@/components/ui/button";
import { session } from "@/lib/supabase";

const steps = [
  {
    icon: Sparkles,
    title: "Start a workspace",
    detail:
      "Sign up with your class email and land straight in a shared workspace with your team.",
  },
  {
    icon: Layers3,
    title: "Shape the plan",
    detail:
      "Break work into epics, stories, tasks, and subtasks with owners, priorities, and dates.",
  },
  {
    icon: ListChecks,
    title: "Run the board",
    detail:
      "Move issues across a Jira-style board, use quick filters, and peek into details without losing context.",
  },
  {
    icon: GitBranch,
    title: "Ship and review",
    detail:
      "Link GitHub pull requests, follow activity, and evaluate assignment submissions in one place.",
  },
];

const heroFeatures = [
  {
    icon: Zap,
    title: "Agile delivery workflow",
    detail: "Plan sprints, track progress, ship faster.",
  },
  {
    icon: Users,
    title: "Collaborative workspace",
    detail: "Work together seamlessly with your team.",
  },
  {
    icon: LineChart,
    title: "Powerful insights",
    detail: "Turn project activity into clear progress.",
  },
  {
    icon: Box,
    title: "Built for engineering",
    detail: "Issues, GitHub, and reviews in one place.",
  },
];

const features = [
  {
    icon: Columns3,
    title: "Jira-style boards",
    detail:
      "Drag issues across statuses with quick filters, priority cues, side-peek details, and keyboard-friendly controls.",
  },
  {
    icon: Layers3,
    title: "Epic-to-subtask hierarchy",
    detail:
      "Give every piece of work a clear parent with keys, labels, acceptance criteria, and live progress.",
  },
  {
    icon: LineChart,
    title: "Sprints and milestones",
    detail:
      "Plan time-boxed sprints, track project milestones, and watch delivery progress without status meetings.",
  },
  {
    icon: FolderKanban,
    title: "Projects that feel like home",
    detail:
      "Each workspace gets its own JetBrains-style accent color, favorites, and a draggable project explorer.",
  },
  {
    icon: GitBranch,
    title: "GitHub integration",
    detail:
      "Link repositories, catch pull requests by issue key, and keep development activity in sync with delivery.",
  },
  {
    icon: ClipboardList,
    title: "Teams, assignments and access",
    detail:
      "Form teams, assign leads, control project privacy, and review versioned submissions with an audit trail.",
  },
];

const productPoints = [
  {
    title: "Issue peek panels",
    detail:
      "keep descriptions, estimates, assignees, and status changes in context.",
  },
  {
    title: "Quick filters",
    detail:
      "surface your issues and overdue work without rebuilding the board.",
  },
  {
    title: "Workspace colors",
    detail:
      "give every team a distinct JetBrains-style identity across projects.",
  },
];

const shotColumns = [
  {
    label: "To do",
    cards: [
      ["TES-18", "Event discovery", "High"],
      ["TES-23", "RSVP management", "Critical"],
    ],
  },
  {
    label: "In progress",
    cards: [
      ["TES-19", "Build event list page", "High"],
      ["TES-24", "Design RSVP model", "Medium"],
    ],
  },
  {
    label: "Done",
    cards: [
      ["TES-12", "Role-based access", "Critical"],
      ["TES-21", "Add empty state", "Low"],
    ],
  },
];

const revealDelay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

export default async function LandingPage() {
  const user = await session();
  if (user) redirect("/dashboard");

  return (
    <div className="landing">
      <LandingEffects />
      <header className="landing-nav">
        <div className="landing-inner landing-nav-inner">
          <Link href="/" className="landing-brand" aria-label="JEERA home">
            <Brand />
          </Link>
          <nav className="landing-links" aria-label="Primary">
            <a href="#workflow">Workflow</a>
            <a href="#product">Product</a>
            <a href="#features">Features</a>
          </nav>
          <div className="landing-actions">
            <Button asChild variant="ghost">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild>
              <Link href="/register">Sign up free</Link>
            </Button>
          </div>
          <LandingMobileMenu />
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="landing-inner hero-grid">
            <div className="hero-copy">
              <h1>
                Plan. Build. Achieve.
                <br />
                <em>Together.</em>
              </h1>
              <p>
                JEERA is your all-in-one workspace for projects, teams, and
                productivity. Plan the work, bring everyone together, and build
                what’s next.
              </p>
              <div className="hero-actions">
                <Button asChild className="button-lg">
                  <Link href="/register">
                    Get started free
                    <ArrowRight size={16} />
                  </Link>
                </Button>
                <Button asChild variant="outline" className="button-lg">
                  <Link href="#features">
                    Explore features
                    <ArrowRight size={16} />
                  </Link>
                </Button>
              </div>
            </div>

            <div className="hero-visual" aria-hidden="true">
              <Image
                src="/hero-colosseum.png"
                alt=""
                fill
                priority
                sizes="(max-width: 900px) 100vw, 75vw"
                className="hero-image"
              />
            </div>
            <div className="hero-feature-row">
              {heroFeatures.map((feature) => (
                <article className="hero-feature" key={feature.title}>
                  <span className="hero-feature-icon">
                    <feature.icon size={17} />
                  </span>
                  <span className="hero-feature-copy">
                    <strong>{feature.title}</strong>
                    <small>{feature.detail}</small>
                  </span>
                  <ArrowRight size={14} className="hero-feature-arrow" />
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="workflow" className="section workflow-section">
          <div className="landing-inner">
            <div className="section-head split-head" data-reveal>
              <div>
                <span className="eyebrow">Workflow</span>
                <h2>
                  From first idea to <em>shipped release</em>
                </h2>
              </div>
              <p>
                A single, predictable path for every piece of work — no
                spreadsheets, no status meetings, no guesswork.
              </p>
            </div>
            <div className="workflow-wrap">
              <span className="workflow-line" data-reveal aria-hidden="true" />
              <ol className="workflow-grid">
                {steps.map((step, index) => (
                  <li
                    key={step.title}
                    data-reveal
                    style={revealDelay(index * 90)}
                  >
                    <div className="step-top">
                      <span className="step-number">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="step-icon">
                        <step.icon size={19} />
                      </span>
                    </div>
                    <h3>{step.title}</h3>
                    <p>{step.detail}</p>
                    <span className="step-arrow" aria-hidden="true">
                      <ArrowRight size={15} />
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section id="product" className="section product-section">
          <div className="landing-inner product-grid">
            <div className="product-copy" data-reveal>
              <span className="eyebrow">Product</span>
              <h2>
                One workspace from first seed to <em>shipped release</em>
              </h2>
              <p>
                Plan the hierarchy, run the board, and keep every detail one
                click away. JEERA gives engineering teams the structure of Jira
                with the clarity of a modern workspace.
              </p>
              <ul className="product-points">
                {productPoints.map((point, index) => (
                  <li key={point.title}>
                    <span className="point-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span>
                      <strong>{point.title}</strong> {point.detail}
                    </span>
                  </li>
                ))}
              </ul>
              <Link href="/register" className="product-link">
                Try the workspace
                <ArrowRight size={15} />
              </Link>
            </div>

            <div
              className="product-visual"
              data-reveal
              style={revealDelay(120)}
            >
              <div className="product-stage" aria-hidden="true">
                <div className="stage-glow" />
                <div className="product-shot">
                  <div className="shot-topbar">
                    <span />
                    <span />
                    <span />
                    <i>app.jeera.dev/projects/test-project/board</i>
                  </div>
                  <div className="shot-app">
                    <aside className="shot-side">
                      <div className="shot-brand">
                        <b>
                          <BrandMark size={13} />
                        </b>{" "}
                        JEERA
                      </div>
                      {[
                        ["Dashboard", false],
                        ["Todo", false],
                        ["Projects", true],
                        ["Teams", false],
                        ["Assignments", false],
                      ].map(([label, active]) => (
                        <span
                          key={String(label)}
                          className={active ? "shot-nav on" : "shot-nav"}
                        >
                          <i />
                          {label}
                        </span>
                      ))}
                    </aside>
                    <div className="shot-main">
                      <div className="shot-head">
                        <div>
                          <small className="shot-crumb">
                            Projects / Test project
                          </small>
                          <strong>Board</strong>
                        </div>
                        <span className="shot-chip">On track</span>
                      </div>
                      <div className="shot-stats">
                        {[
                          ["Completed", "68%"],
                          ["In progress", "14"],
                          ["Due this week", "6"],
                        ].map(([label, value]) => (
                          <div key={label} className="shot-stat">
                            <small>{label}</small>
                            <b>{value}</b>
                          </div>
                        ))}
                      </div>
                      <div className="shot-cols">
                        {shotColumns.map((column) => (
                          <div className="shot-col" key={column.label}>
                            <small>
                              {column.label} <i>{column.cards.length}</i>
                            </small>
                            {column.cards.map(([key, title, priority]) => (
                              <div className="shot-card" key={key}>
                                <div className="shot-card-top">
                                  <span>{key}</span>
                                  <i />
                                </div>
                                <b>{title}</b>
                                <div className="shot-card-meta">
                                  <span>{priority}</span>
                                  <em />
                                </div>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="floating-peek">
                  <div className="peek-top">
                    <span className="peek-key">TES-19</span>
                    <span className="peek-status">In Progress</span>
                  </div>
                  <strong>Build event list page</strong>
                  <p>Search, filters, and empty state for campus events.</p>
                  <div className="peek-progress">
                    <span />
                  </div>
                  <div className="peek-foot">
                    <span>High</span>
                    <span>8h</span>
                    <span>Dec 20</span>
                  </div>
                </div>

                <div className="floating-tree">
                  <small>Epic hierarchy</small>
                  <div className="tree-node epic">
                    <i />
                    Campus event platform
                  </div>
                  <div className="tree-node story">
                    <span />
                    <i />
                    Event discovery
                  </div>
                  <div className="tree-node task">
                    <span />
                    <i />
                    Build event list page
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="section section-alt features-section">
          <div className="landing-inner">
            <div className="section-head split-head" data-reveal>
              <div>
                <span className="eyebrow">Features</span>
                <h2>
                  Everything your team needs to <em>deliver</em>
                </h2>
              </div>
              <p>
                Purpose-built for engineering work, with the structure and
                controls modern teams expect.
              </p>
            </div>
            <div className="feature-grid">
              {features.map((feature, index) => (
                <article
                  className="feature-card"
                  key={feature.title}
                  data-reveal
                  style={revealDelay(index * 65)}
                >
                  <div className="feature-top">
                    <span className="feature-index">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="feature-icon">
                      <feature.icon size={19} />
                    </span>
                  </div>
                  <h3>{feature.title}</h3>
                  <p>{feature.detail}</p>
                  <span className="feature-arrow" aria-hidden="true">
                    <ArrowRight size={14} />
                  </span>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section cta-section">
          <div className="landing-inner">
            <div className="cta-band" data-reveal>
              <div className="cta-glow" aria-hidden="true" />
              <div className="cta-copy">
                <span className="eyebrow">Start building</span>
                <h2>
                  Give your team a calmer way to <em>ship.</em>
                </h2>
                <p>
                  Sign up, invite your classmates, and start shipping in
                  minutes.
                </p>
              </div>
              <div className="cta-side">
                <Button asChild className="button-lg cta-button">
                  <Link href="/register">
                    Create your workspace
                    <ArrowRight size={16} />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-inner footer-main">
          <div className="footer-brand">
            <Brand />
            <p>One focused home for your team’s projects, tasks, and ideas.</p>
          </div>
          <div className="footer-links">
            <div className="footer-column">
              <h2>Product</h2>
              <nav aria-label="Product">
                <a href="#workflow">Workflow</a>
                <a href="#product">Product overview</a>
                <a href="#features">Features</a>
              </nav>
            </div>
            <div className="footer-column">
              <h2>Workspace</h2>
              <nav aria-label="Workspace">
                <Link href="/login">Student sign in</Link>
                <Link href="/register">Create an account</Link>
                <Link href="/login?portal=mentor">Mentor portal</Link>
              </nav>
            </div>
            <div className="footer-column">
              <h2>Explore</h2>
              <nav aria-label="Explore">
                <a href="#workflow">How it works</a>
                <a href="#product">Issue tracking</a>
                <a href="#features">For engineering teams</a>
              </nav>
            </div>
          </div>
        </div>
        <div className="landing-inner footer-meta">
          <span>Plan work. Build together.</span>
          <small>
            © {new Date().getFullYear()} JEERA. All rights reserved.
          </small>
        </div>
        <div className="footer-art" aria-hidden="true" />
      </footer>
    </div>
  );
}
