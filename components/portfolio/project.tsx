import { portfolio } from "../../content/portfolio";
import { Arrow } from "./arrow";
import "./project.css";

export function Project() {
  return (
    <section className="block work" id="work" aria-labelledby="work-heading">
      <h2 id="work-heading">{portfolio.work}</h2>
      <a className="project" href={portfolio.url}>
        <svg className="product-mark" viewBox="0 0 32 32" aria-hidden>
          <path
            d="M0 0 L24 0 A8 8 0 0 1 32 8 L32 32 L8 32 A8 8 0 0 1 0 24 Z"
            fill="#3D6B4F"
          />
          <g fill="#FCFCFA">
            <path d="M10 8.5h3.4v15H10Z" />
            <path d="M13.4 14.1h5.2v3.4h-5.2Z" />
            <path d="M18.6 8.5H22v15h-3.4Z" />
          </g>
        </svg>
        <span className="project-words">
          <strong>
            {portfolio.project}
            <Arrow />
          </strong>
          <small>{portfolio.role}</small>
          <span className="project-cta">{portfolio.projectLink}</span>
        </span>
      </a>
      <p>{portfolio.description}</p>
    </section>
  );
}
