// First, so that each section's own stylesheet can override it.
import "./portfolio.css";
import { Workflow } from "./workflow/workflow";
import { portfolio as p } from "../../content/portfolio";
import { Calendar } from "./calendar";
import { Tools } from "./tools";
import { Project } from "./project";
import { Contact } from "./contact";
import { activity } from "../../lib/activity";

export async function Portfolio() {
  const calendar = await activity();
  return (
    <div className="portfolio">
      <Project />
      <Calendar {...calendar} />
      <Tools />
      <Workflow />
      <section className="block education">
        <h2>{p.education}</h2>
        <ol>
          {p.schools.map(([year, degree, school], i) => (
            <li key={year}>
              <span className="waypoint" aria-hidden />
              {i === 0 && <span className="climber" aria-hidden />}
              <span className="micro">{year}</span>
              <div>
                <strong>{degree}</strong>
                <small>{school}</small>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <Contact />
    </div>
  );
}
