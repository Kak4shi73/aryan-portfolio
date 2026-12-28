import { preload } from "react-dom";
import { Portfolio } from "../components/portfolio/portfolio";
import { site } from "../content/site";
import { Entrances } from "../components/entrances";
import { Trail } from "../components/trail/trail";
import { Sun } from "../components/trail/art";
import { Glass } from "../components/hero/glass";
import { Guide } from "../components/guide/guide";
import { Disclosure } from "../components/portfolio/disclosure";
import { portfolio as p } from "../content/portfolio";
import "../components/hero/hero.css";
export const revalidate = 21600;
export default function Home() {
  for (const name of ["mountains", "clouds", "trail"])
    preload(`/${name}.png`, { as: "image" });
  return (
    <main id="top">
      <Guide />
      <Trail>
        <section className="intro">
          <h1>
            {site.name}
            <svg
              className="flash"
              aria-hidden="true"
              viewBox="0 0 40 40"
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
            >
              <path pathLength="1" d="M5 19 9 4" />
              <path pathLength="1" d="M16 24 31 10" />
              <path pathLength="1" d="M22 34 36 31" />
            </svg>
          </h1>
          <p>
            {site.intro} <em>{site.emphasis}</em>
          </p>
          <nav className="section-links" aria-label={site.sections}>
            <a className="work-link" href="#work">
              {site.work}
              <span aria-hidden="true">↓</span>
            </a>
            <a href="#stack">{site.stack}</a>
            <a href="#contact">{site.contact}</a>
          </nav>
        </section>
        {/* The sun rises from behind the glass, so the two are placed together. */}
        <div className="dawn">
          <Sun />
          <div className="pane" data-glass="">
            <Glass />
            <div className="bio">
              <p>{p.bio}</p>
              <Disclosure />
            </div>
          </div>
        </div>
      </Trail>
      <Portfolio />
      <Entrances />
    </main>
  );
}
