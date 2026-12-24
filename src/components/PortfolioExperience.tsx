"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Crosshair,
  Mail,
  RotateCcw,
  Target,
  X,
  ChevronDown,
  Sparkles,
  Code2,
} from "lucide-react";

function GitHubIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.04 0 0 .97-.31 3.18 1.18a11.02 11.02 0 0 1 5.8 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.58.23 2.75.11 3.04.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.13 0 1.54-.01 2.78-.01 3.16 0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  );
}

function LinkedInIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05c.47-.9 1.63-1.85 3.36-1.85 3.59 0 4.26 2.36 4.26 5.44v6.3ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
    </svg>
  );
}
import {
  BULLSEYE_SCROLL,
  OWNER_PROFILE,
  PORTFOLIO_PROJECTS,
  PortfolioProject,
} from "@/data/projects";
import {
  BulletPortfolioScene,
  SceneTelemetry,
} from "@/components/scene/BulletPortfolioScene";

const INITIAL_TELEMETRY: SceneTelemetry = {
  progress: 0,
  distanceMeters: 0,
  velocityMs: 0,
  phase: "aim",
  activeProjectId: null,
  activeProjectProximity: 0,
  bullseyeHit: false,
};

export default function PortfolioExperience() {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<BulletPortfolioScene | null>(null);

  const [telemetry, setTelemetry] = useState<SceneTelemetry>(INITIAL_TELEMETRY);
  const [selectedProject, setSelectedProject] = useState<PortfolioProject | null>(
    null
  );
  const [aboutOpen, setAboutOpen] = useState(false);

  const activeProject = useMemo(
    () =>
      telemetry.activeProjectId
        ? PORTFOLIO_PROJECTS.find((p) => p.id === telemetry.activeProjectId) ?? null
        : null,
    [telemetry.activeProjectId]
  );

  const scrollToProgress = useCallback((progress: number) => {
    const maxScroll =
      document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll <= 0) return;
    window.scrollTo({
      top: Math.max(0, Math.min(1, progress)) * maxScroll,
      behavior: "smooth",
    });
  }, []);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const scene = new BulletPortfolioScene(host, (next) => {
      setTelemetry(next);
    });
    sceneRef.current = scene;

    const updateScroll = () => {
      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll <= 0) {
        scene.setTargetProgress(0);
        return;
      }
      scene.setTargetProgress(window.scrollY / maxScroll);
    };

    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("resize", updateScroll);

    return () => {
      window.removeEventListener("scroll", updateScroll);
      window.removeEventListener("resize", updateScroll);
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedProject(null);
        setAboutOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const heroOpacity = Math.max(0, 1 - telemetry.progress / 0.068);
  const finaleOpacity =
    telemetry.progress >= 0.92
      ? Math.min(1, (telemetry.progress - 0.92) / 0.045)
      : 0;

  const phaseLabel = (() => {
    switch (telemetry.phase) {
      case "aim":
        return "CHAMBERED";
      case "fire":
        return "BANG! FIRED";
      case "whip":
        return "LOCK-ON";
      case "range":
        return activeProject ? `TARGET ${activeProject.index}` : "BULLET CAM";
      case "bullseye":
        return telemetry.bullseyeHit ? "BULLSEYE!" : "FINAL RUN";
    }
  })();

  const cardVisible =
    activeProject !== null &&
    telemetry.phase === "range" &&
    telemetry.activeProjectProximity > 0.34;

  return (
    <div ref={scrollContainerRef} className="relative w-full h-[900vh] bg-[#2b1c26]">
      {/* Sticky full-viewport cel-shaded 3D stage */}
      <div className="sticky top-0 left-0 w-full h-screen overflow-hidden">
        <div
          ref={canvasHostRef}
          className="absolute inset-0 w-full h-full"
          aria-hidden="true"
        />

        {/* Crisp graphic-novel vignette */}
        <div className="cinematic-vignette pointer-events-none absolute inset-0" />

        {/* Subtle inked crosshair reticle during bullet-cam flight */}
        {telemetry.phase === "range" && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-50 transition-opacity duration-300">
            <div className="relative w-16 h-16">
              <span className="absolute left-1/2 top-0 -translate-x-1/2 w-[3px] h-4 bg-yellow-300 border border-[#0a0a0c]" />
              <span className="absolute left-1/2 bottom-0 -translate-x-1/2 w-[3px] h-4 bg-yellow-300 border border-[#0a0a0c]" />
              <span className="absolute top-1/2 left-0 -translate-y-1/2 h-[3px] w-4 bg-yellow-300 border border-[#0a0a0c]" />
              <span className="absolute top-1/2 right-0 -translate-y-1/2 h-[3px] w-4 bg-yellow-300 border border-[#0a0a0c]" />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-red-500 border border-[#0a0a0c]" />
            </div>
          </div>
        )}

        {/* Top Borderlands Graphic-Novel Header */}
        <header className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between px-4 sm:px-8 py-4 sm:py-5">
          <button
            onClick={() => scrollToProgress(0)}
            className="comic-panel-sm -skew-x-6 flex items-center gap-2.5 bg-[#facc15] px-3.5 py-2 text-left transition hover:-translate-y-0.5 cursor-pointer"
          >
            <span className="skew-x-6 flex h-7 w-7 items-center justify-center rounded-sm border-2 border-[#0a0a0c] bg-[#0a0a0c] text-[#facc15]">
              <Crosshair className="h-4 w-4" />
            </span>
            <div className="skew-x-6 leading-tight">
              <div className="text-xs sm:text-sm font-black italic tracking-[0.08em] text-[#0a0a0c]">
                {OWNER_PROFILE.name}
              </div>
              <div className="font-mono text-[9px] font-bold tracking-[0.1em] text-[#0a0a0c]/80 uppercase">
                {OWNER_PROFILE.role}
              </div>
            </div>
          </button>

          {/* Center ballistic telemetry strip */}
          <div className="hidden md:flex comic-panel-sm -skew-x-6 items-center gap-4 bg-[#18141a]/92 px-4 py-1.5 font-mono text-[11px] font-bold tracking-wider text-amber-100">
            <span className="skew-x-6 flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full border border-[#0a0a0c] ${
                  telemetry.bullseyeHit
                    ? "bg-yellow-300"
                    : telemetry.phase === "aim"
                    ? "bg-red-500 animate-pulse"
                    : "bg-sky-400"
                }`}
              />
              {phaseLabel}
            </span>
            <span className="skew-x-6 h-3.5 w-[2px] bg-amber-300/30" />
            <span className="skew-x-6">
              RNG <strong className="text-yellow-300">{String(telemetry.distanceMeters).padStart(3, "0")}m</strong>
            </span>
            <span className="skew-x-6 h-3.5 w-[2px] bg-amber-300/30" />
            <span className="skew-x-6">
              VEL <strong className="text-sky-300">{telemetry.velocityMs} m/s</strong>
            </span>
          </div>

          <nav className="flex items-center gap-2 sm:gap-2.5">
            <button
              onClick={() => setAboutOpen(true)}
              className="comic-panel-sm -skew-x-6 bg-[#18141a]/92 px-3.5 py-1.5 font-mono text-[11px] font-bold tracking-wider uppercase text-amber-100 transition hover:bg-[#38bdf8] hover:text-[#0a0a0c] cursor-pointer"
            >
              <span className="block skew-x-6">About</span>
            </button>
            <button
              onClick={() => scrollToProgress(PORTFOLIO_PROJECTS[0].scrollAt)}
              className="hidden sm:inline-flex comic-panel-sm -skew-x-6 bg-[#18141a]/92 px-3.5 py-1.5 font-mono text-[11px] font-bold tracking-wider uppercase text-amber-100 transition hover:bg-[#facc15] hover:text-[#0a0a0c] cursor-pointer"
            >
              <span className="block skew-x-6">Works</span>
            </button>
            <button
              onClick={() => scrollToProgress(BULLSEYE_SCROLL)}
              className="comic-panel-sm -skew-x-6 bg-[#dc2626] px-3.5 py-1.5 font-mono text-[11px] font-black tracking-wider uppercase text-yellow-200 transition hover:bg-[#ef4444] cursor-pointer"
            >
              <span className="block skew-x-6">Bullseye</span>
            </button>
          </nav>
        </header>

        {/* Right-edge Vertical Target Track */}
        <aside
          aria-label="Portfolio range navigation"
          className="hidden sm:flex fixed right-5 lg:right-7 top-1/2 -translate-y-1/2 z-30 flex-col items-end gap-2.5"
        >
          <button
            onClick={() => scrollToProgress(0)}
            className="group flex items-center gap-2 cursor-pointer"
            title="Start / Gunslinger"
          >
            <span
              className={`font-mono text-[10px] font-black tracking-widest uppercase comic-text-shadow transition ${
                telemetry.progress < 0.18
                  ? "text-yellow-300 opacity-100"
                  : "text-amber-100 opacity-0 group-hover:opacity-100"
              }`}
            >
              Fire
            </span>
            <span
              className={`h-3 w-3 rotate-45 border-2 border-[#0a0a0c] transition-transform ${
                telemetry.progress < 0.18
                  ? "bg-yellow-300 scale-125"
                  : "bg-[#18141a] group-hover:bg-yellow-300"
              }`}
            />
          </button>

          <span className="h-3 w-[2px] bg-[#0a0a0c] mr-[5px]" />

          {PORTFOLIO_PROJECTS.map((project) => {
            const isActive = activeProject?.id === project.id && telemetry.phase === "range";
            const passed = telemetry.progress > project.scrollAt + 0.04;
            return (
              <button
                key={project.id}
                onClick={() => scrollToProgress(project.scrollAt)}
                className="group flex items-center gap-2 cursor-pointer"
                title={`${project.index} — ${project.title}`}
              >
                <span
                  className={`font-mono text-[10px] font-black tracking-widest comic-text-shadow transition ${
                    isActive
                      ? "text-yellow-300 opacity-100"
                      : "text-amber-100 opacity-0 group-hover:opacity-100"
                  }`}
                >
                  {project.index}
                </span>
                <span
                  className="h-3 w-3 border-2 border-[#0a0a0c] transition-all"
                  style={{
                    backgroundColor: isActive || passed ? project.accentColor : "#18141a",
                    transform: isActive ? "scale(1.3) rotate(45deg)" : "scale(1)",
                  }}
                />
              </button>
            );
          })}

          <span className="h-3 w-[2px] bg-[#0a0a0c] mr-[5px]" />

          <button
            onClick={() => scrollToProgress(BULLSEYE_SCROLL)}
            className="group flex items-center gap-2 cursor-pointer"
            title="Bullseye / Contact"
          >
            <span
              className={`font-mono text-[10px] font-black tracking-widest uppercase comic-text-shadow transition ${
                telemetry.phase === "bullseye"
                  ? "text-yellow-300 opacity-100"
                  : "text-amber-100 opacity-0 group-hover:opacity-100"
              }`}
            >
              Hit
            </span>
            <span
              className={`flex h-5 w-5 -mr-[4px] items-center justify-center rounded-full border-2 border-[#0a0a0c] transition-all ${
                telemetry.phase === "bullseye"
                  ? "bg-yellow-300 text-[#0a0a0c] scale-110"
                  : "bg-[#dc2626] text-yellow-200 group-hover:scale-110"
              }`}
            >
              <Target className="h-3 w-3" />
            </span>
          </button>
        </aside>

        {/* Bottom inked progress meter */}
        <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-30 h-2 border-t-2 border-[#0a0a0c] bg-[#18141a]">
          <div
            className="h-full bg-gradient-to-r from-[#facc15] via-[#f97316] to-[#dc2626] transition-[width] duration-75"
            style={{ width: `${Math.round(telemetry.progress * 100)}%` }}
          />
        </div>

        {/* ACT 1: Graphic-Novel Hero Overlay */}
        {heroOpacity > 0.01 && (
          <section
            style={{
              opacity: heroOpacity,
              transform: `translateY(${(1 - heroOpacity) * -22}px)`,
            }}
            className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between px-6 sm:px-12 lg:px-16 py-24"
          >
            <div className="flex flex-1 items-center justify-end">
              <div className="pointer-events-auto max-w-lg text-left sm:text-right">
                <div className="mb-3 inline-flex comic-panel-sm -skew-x-6 items-center gap-2 bg-[#facc15] px-3 py-1 font-mono text-[11px] font-black tracking-[0.14em] text-[#0a0a0c] uppercase">
                  <Sparkles className="h-3.5 w-3.5 skew-x-6" />
                  <span className="skew-x-6">{OWNER_PROFILE.availability}</span>
                </div>
                <h1 className="comic-text-shadow text-5xl sm:text-6xl lg:text-7xl font-black italic uppercase tracking-tight leading-[0.94] text-white">
                  Take your
                  <br />
                  <span className="text-[#facc15]">best shot.</span>
                </h1>
                <div className="mt-4 inline-block comic-panel-sm bg-[#18141a]/88 px-4 py-3 text-left sm:text-right">
                  <p className="text-sm sm:text-base font-medium text-amber-50/95 leading-relaxed max-w-md">
                    {OWNER_PROFILE.tagline}
                  </p>
                </div>
                <div className="mt-6 flex flex-wrap items-center sm:justify-end gap-3">
                  <button
                    onClick={() => scrollToProgress(PORTFOLIO_PROJECTS[0].scrollAt)}
                    className="group comic-panel -skew-x-6 inline-flex items-center gap-2 bg-[#facc15] px-6 py-3 text-sm font-black italic uppercase tracking-wide text-[#0a0a0c] transition hover:-translate-y-0.5 hover:bg-[#fde047] cursor-pointer"
                  >
                    <span className="skew-x-6 inline-flex items-center gap-2">
                      Fire &amp; Explore
                      <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                  </button>
                  <button
                    onClick={() => setAboutOpen(true)}
                    className="comic-panel -skew-x-6 inline-flex items-center gap-2 bg-[#18141a] px-5 py-3 text-sm font-bold italic uppercase tracking-wide text-amber-100 transition hover:-translate-y-0.5 hover:bg-[#38bdf8] hover:text-[#0a0a0c] cursor-pointer"
                  >
                    <span className="skew-x-6">Dossier</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center gap-1.5 text-center">
              <span className="comic-panel-sm -skew-x-6 bg-[#facc15] px-3 py-0.5 font-mono text-[11px] font-black tracking-[0.2em] text-[#0a0a0c] uppercase animate-subtle-glow">
                <span className="block skew-x-6">Scroll to fire</span>
              </span>
              <div className="relative h-8 w-[3px] overflow-hidden bg-[#0a0a0c]">
                <span className="animate-scroll-line absolute inset-x-0 top-0 h-4 bg-yellow-300" />
              </div>
              <ChevronDown className="h-4 w-4 text-yellow-300 drop-shadow-[0_2px_0_#0a0a0c] -mt-1" />
            </div>
          </section>
        )}

        {/* ACT 3: Active Target Project Card (Graphic-Novel Panel) */}
        {activeProject && (
          <div
            className={`fixed bottom-8 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 z-20 w-[calc(100%-2.5rem)] sm:w-[365px] lg:w-[405px] transition-all duration-300 ease-out ${
              activeProject.cardSide === "left"
                ? "left-5 sm:left-10 lg:left-14"
                : "left-5 sm:left-auto sm:right-16 lg:right-20"
            } ${
              cardVisible
                ? "opacity-100 translate-y-0 sm:-translate-y-1/2 pointer-events-auto"
                : "opacity-0 translate-y-6 pointer-events-none"
            }`}
          >
            <article className="comic-panel comic-halftone bg-[#1a151c]/95 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <span
                  className="-skew-x-6 inline-flex items-center gap-1.5 border-2 border-[#0a0a0c] px-2.5 py-0.5 font-mono text-[11px] font-black tracking-[0.12em] uppercase text-[#0a0a0c]"
                  style={{ backgroundColor: activeProject.accentColor }}
                >
                  <Target className="h-3 w-3 skew-x-6" />
                  <span className="skew-x-6">Target {activeProject.index}</span>
                </span>
                <span className="font-mono text-[11px] font-bold text-amber-200/85">
                  {activeProject.category.toUpperCase()} • {activeProject.year}
                </span>
              </div>

              <h2 className="mt-3 text-2xl font-black italic uppercase tracking-tight text-white comic-text-shadow">
                {activeProject.title}
              </h2>
              <p
                className="text-xs font-mono font-bold uppercase tracking-wider mt-0.5"
                style={{ color: activeProject.accentColor }}
              >
                {activeProject.subtitle}
              </p>

              <p className="mt-3 text-sm text-amber-50/90 leading-relaxed line-clamp-3">
                {activeProject.summary}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {activeProject.metrics.map((metric) => (
                  <div
                    key={metric.label}
                    className="comic-panel-sm bg-[#0f0c11] px-3 py-2"
                  >
                    <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      {metric.label}
                    </div>
                    <div
                      className="text-lg font-black italic"
                      style={{ color: activeProject.accentColor }}
                    >
                      {metric.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {activeProject.tech.map((t) => (
                  <span
                    key={t}
                    className="border-2 border-[#0a0a0c] bg-[#2a222d] px-2 py-0.5 font-mono text-[10px] font-bold text-amber-100"
                  >
                    {t}
                  </span>
                ))}
              </div>

              <div className="mt-5 flex items-center gap-2.5">
                <button
                  onClick={() => setSelectedProject(activeProject)}
                  className="comic-panel-sm -skew-x-6 flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-black italic uppercase tracking-wider text-[#0a0a0c] transition hover:brightness-110 cursor-pointer"
                  style={{ backgroundColor: activeProject.accentColor }}
                >
                  <span className="skew-x-6 inline-flex items-center gap-1.5">
                    Inspect Target
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </button>
                <a
                  href={activeProject.repoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="comic-panel-sm inline-flex h-10 w-10 items-center justify-center bg-[#0f0c11] text-amber-100 transition hover:bg-[#facc15] hover:text-[#0a0a0c]"
                  title="Source Code"
                >
                  <GitHubIcon className="h-4 w-4" />
                </a>
              </div>
            </article>
          </div>
        )}

        {/* ACT 4: Bullseye Finale Contact Overlay */}
        {finaleOpacity > 0.01 && (
          <section
            style={{
              opacity: finaleOpacity,
              transform: `translateY(${(1 - finaleOpacity) * 24}px)`,
            }}
            className="pointer-events-none fixed inset-0 z-20 flex items-end sm:items-center px-5 sm:px-12 lg:px-16 pb-10 sm:pb-0"
          >
            <div className="pointer-events-auto comic-panel comic-halftone max-w-md bg-[#1a151c]/95 p-6 sm:p-8">
              <div className="-skew-x-6 inline-flex items-center gap-2 border-2 border-[#0a0a0c] bg-[#dc2626] px-3 py-1 font-mono text-[11px] font-black tracking-[0.16em] text-yellow-200 uppercase">
                <Target className="h-3.5 w-3.5 skew-x-6" />
                <span className="skew-x-6">Direct Hit • Bullseye!</span>
              </div>

              <h2 className="mt-4 text-3xl sm:text-4xl font-black italic uppercase tracking-tight text-white comic-text-shadow">
                Let&apos;s hit your
                <br />
                <span className="text-[#facc15]">next target.</span>
              </h2>

              <p className="mt-3 text-sm text-amber-50/90 leading-relaxed">
                Every placeholder target along this canyon is ready for your real
                projects. Reach out below to collaborate, hire, or just say hi.
              </p>

              <div className="mt-6 flex flex-wrap gap-2.5">
                <a
                  href={`mailto:${OWNER_PROFILE.email}`}
                  className="comic-panel-sm -skew-x-6 inline-flex items-center gap-2 bg-[#facc15] px-4 py-2.5 text-sm font-black italic uppercase text-[#0a0a0c] transition hover:bg-[#fde047]"
                >
                  <Mail className="h-4 w-4 skew-x-6" />
                  <span className="skew-x-6">{OWNER_PROFILE.email}</span>
                </a>
              </div>

              <div className="mt-4 flex items-center gap-2.5">
                <a
                  href={OWNER_PROFILE.github}
                  target="_blank"
                  rel="noreferrer"
                  className="comic-panel-sm inline-flex items-center gap-1.5 bg-[#0f0c11] px-3 py-2 font-mono text-[11px] font-bold text-amber-100 transition hover:bg-[#38bdf8] hover:text-[#0a0a0c]"
                >
                  <GitHubIcon className="h-3.5 w-3.5" />
                  GitHub
                </a>
                <a
                  href={OWNER_PROFILE.linkedin}
                  target="_blank"
                  rel="noreferrer"
                  className="comic-panel-sm inline-flex items-center gap-1.5 bg-[#0f0c11] px-3 py-2 font-mono text-[11px] font-bold text-amber-100 transition hover:bg-[#38bdf8] hover:text-[#0a0a0c]"
                >
                  <LinkedInIcon className="h-3.5 w-3.5" />
                  LinkedIn
                </a>
                <button
                  onClick={() => scrollToProgress(0)}
                  className="ml-auto comic-panel-sm inline-flex items-center gap-1.5 bg-[#dc2626] px-3 py-2 font-mono text-[11px] font-black uppercase text-yellow-200 transition hover:bg-[#ef4444] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reload
                </button>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Case Study Detail Modal */}
      {selectedProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setSelectedProject(null)}
        >
          <div
            className="comic-panel comic-halftone relative w-full max-w-2xl bg-[#1a151c] p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedProject(null)}
              className="comic-panel-sm absolute top-5 right-5 flex h-9 w-9 items-center justify-center bg-[#dc2626] text-yellow-200 transition hover:bg-[#ef4444] cursor-pointer"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="-skew-x-6 inline-flex items-center gap-1.5 border-2 border-[#0a0a0c] px-3 py-1 font-mono text-[11px] font-black uppercase tracking-widest text-[#0a0a0c]"
                style={{ backgroundColor: selectedProject.accentColor }}
              >
                <span className="skew-x-6">Target // {selectedProject.index}</span>
              </span>
              <span className="font-mono text-xs font-bold text-amber-200/80">
                {selectedProject.category.toUpperCase()} • {selectedProject.year} • {selectedProject.role}
              </span>
            </div>

            <h3 className="mt-4 text-3xl font-black italic uppercase text-white comic-text-shadow">
              {selectedProject.title}
            </h3>
            <p
              className="font-mono text-xs font-bold uppercase tracking-wider mt-1"
              style={{ color: selectedProject.accentColor }}
            >
              {selectedProject.subtitle}
            </p>

            <div
              className="comic-panel-sm mt-5 flex h-44 w-full flex-col items-center justify-center bg-[#0f0c11] text-center px-6"
              style={{ borderColor: selectedProject.accentColor }}
            >
              <Code2
                className="h-8 w-8 mb-2"
                style={{ color: selectedProject.accentColor }}
              />
              <span className="font-mono text-xs font-bold uppercase tracking-widest text-amber-100">
                Placeholder Preview Media
              </span>
              <span className="mt-1 text-xs text-zinc-400">
                Replace with your screenshot, video demo, or live embed
              </span>
            </div>

            <p className="mt-5 text-sm sm:text-base text-amber-50/90 leading-relaxed">
              {selectedProject.summary}
            </p>

            <div className="mt-5">
              <h4 className="font-mono text-[11px] font-black uppercase tracking-widest text-yellow-300 mb-2.5">
                Key Highlights
              </h4>
              <ul className="space-y-2">
                {selectedProject.highlights.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-sm text-amber-50"
                  >
                    <span
                      className="mt-1.5 h-2 w-2 rotate-45 border border-[#0a0a0c] shrink-0"
                      style={{ backgroundColor: selectedProject.accentColor }}
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {selectedProject.tech.map((t) => (
                <span
                  key={t}
                  className="border-2 border-[#0a0a0c] bg-[#2a222d] px-2.5 py-1 font-mono text-xs font-bold text-amber-100"
                >
                  {t}
                </span>
              ))}
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href={selectedProject.liveUrl}
                target="_blank"
                rel="noreferrer"
                className="comic-panel-sm -skew-x-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-black italic uppercase text-[#0a0a0c] transition hover:brightness-110"
                style={{ backgroundColor: selectedProject.accentColor }}
              >
                <span className="skew-x-6 inline-flex items-center gap-2">
                  Live Demo
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </a>
              <a
                href={selectedProject.repoUrl}
                target="_blank"
                rel="noreferrer"
                className="comic-panel-sm -skew-x-6 inline-flex items-center gap-2 bg-[#0f0c11] px-5 py-2.5 text-sm font-bold italic uppercase text-amber-100 transition hover:bg-[#38bdf8] hover:text-[#0a0a0c]"
              >
                <span className="skew-x-6 inline-flex items-center gap-2">
                  <GitHubIcon className="h-4 w-4" />
                  Source Code
                </span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* About Dossier Modal */}
      {aboutOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setAboutOpen(false)}
        >
          <div
            className="comic-panel comic-halftone relative w-full max-w-xl bg-[#1a151c] p-6 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setAboutOpen(false)}
              className="comic-panel-sm absolute top-5 right-5 flex h-9 w-9 items-center justify-center bg-[#dc2626] text-yellow-200 transition hover:bg-[#ef4444] cursor-pointer"
              aria-label="Close about modal"
            >
              <X className="h-4 w-4" />
            </button>

            <span className="-skew-x-6 inline-flex items-center gap-1.5 border-2 border-[#0a0a0c] bg-[#facc15] px-3 py-1 font-mono text-[11px] font-black uppercase tracking-widest text-[#0a0a0c]">
              <span className="skew-x-6">Profile // Dossier</span>
            </span>

            <h3 className="mt-4 text-3xl font-black italic uppercase text-white comic-text-shadow">
              {OWNER_PROFILE.name}
            </h3>
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-sky-300 mt-1">
              {OWNER_PROFILE.role} • {OWNER_PROFILE.location}
            </p>

            <p className="mt-5 text-sm sm:text-base text-amber-50/90 leading-relaxed">
              {OWNER_PROFILE.bio}
            </p>

            <div className="mt-6 grid grid-cols-3 gap-3">
              {OWNER_PROFILE.stats.map((stat) => (
                <div
                  key={stat.label}
                  className="comic-panel-sm bg-[#0f0c11] p-3 text-center"
                >
                  <div className="text-xl sm:text-2xl font-black italic text-[#facc15]">
                    {stat.value}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={() => {
                  setAboutOpen(false);
                  scrollToProgress(BULLSEYE_SCROLL);
                }}
                className="comic-panel-sm -skew-x-6 inline-flex items-center gap-2 bg-[#facc15] px-5 py-2.5 text-sm font-black italic uppercase text-[#0a0a0c] transition hover:bg-[#fde047] cursor-pointer"
              >
                <span className="skew-x-6 inline-flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  Get in Touch
                </span>
              </button>
              <a
                href={OWNER_PROFILE.github}
                target="_blank"
                rel="noreferrer"
                className="comic-panel-sm -skew-x-6 inline-flex items-center gap-2 bg-[#0f0c11] px-4 py-2.5 text-sm font-bold italic uppercase text-amber-100 transition hover:bg-[#38bdf8] hover:text-[#0a0a0c]"
              >
                <span className="skew-x-6 inline-flex items-center gap-2">
                  <GitHubIcon className="h-4 w-4" />
                  GitHub
                </span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
