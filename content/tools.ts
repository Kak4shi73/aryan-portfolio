export const tools = {
  typescript: ["TypeScript", "I define how data moves between components."],
  javascript: ["JavaScript", "I script what happens in the browser."],
  html5: ["HTML5", "I give every page a structure that makes sense."],
  css: ["CSS", "I shape layout, type and the small motions."],
  react: ["React", "I build the parts you interact with."],
  nextdotjs: ["Next.js", "I put pages and server logic in one app."],
  tailwindcss: ["Tailwind CSS", "I tune spacing and responsive layouts."],
  radixui: ["Radix UI", "I build accessible menus and dialogs on it."],
  shadcnui: ["shadcn/ui", "I start from its components and reshape them."],
  nodedotjs: ["Node.js", "I write server code and scripts."],
  python: ["Python", "I write scripts and small tools with it."],
  postgresql: ["PostgreSQL", "I design tables and query the data."],
  supabase: ["Supabase", "I store and retrieve application data."],
  clerk: ["Clerk", "I use it for sign-in and user accounts."],
  dodopayments: ["Dodo Payments", "I use it to take payments."],
  git: ["Git", "I keep track of changes as I build."],
  github: ["GitHub", "I keep my work and its history together."],
  gsap: ["GSAP", "I choreograph motion across an interface."],
  motion: ["Motion", "I give React components springs and gestures."],
  remotion: ["Remotion", "I make videos out of React code."],
  webgl: ["WebGL", "I draw the light, water and cat at the lake."],
  playwright: ["Playwright", "I test the interactions in a browser."],
  vitest: ["Vitest", "I check the logic with unit tests."],
  vercel: ["Vercel", "I preview and deploy my sites there."],
  opencode: ["OpenCode", "I use it for quick iterations."],
  codex: ["Codex", "I pair with Codex to write and check code."],
  openai: ["GPT", "I plan features and work through database decisions."],
  claudecode: ["Claude Code", "My main workspace for exploring UI ideas."],
  claude: ["Claude", "Opus for design, Sonnet for everyday tasks."],
  t3: ["T3 Code", "Another workspace for coding with agents."],
  deepseek: ["DeepSeek", "One of my regular coding models."],
  hermesagent: ["Hermes Agent", "My favourite AI agent."],
} as const;
export type Tool = keyof typeof tools;

/** The five colourways of the keyset. */
export const families = {
  interface: "Interface",
  backend: "Backend",
  motion: "Motion",
  delivery: "Ship & test",
  agents: "AI & agents",
} as const;
export type Family = keyof typeof families;

export const members: Record<Family, Tool[]> = {
  interface: [
    "typescript",
    "javascript",
    "html5",
    "css",
    "react",
    "nextdotjs",
    "tailwindcss",
    "radixui",
    "shadcnui",
  ],
  backend: [
    "nodedotjs",
    "python",
    "postgresql",
    "supabase",
    "clerk",
    "dodopayments",
  ],
  motion: ["gsap", "motion", "remotion", "webgl"],
  delivery: ["git", "github", "playwright", "vitest", "vercel"],
  agents: [
    "opencode",
    "codex",
    "openai",
    "claudecode",
    "claude",
    "t3",
    "deepseek",
    "hermesagent",
  ],
};

export const board = {
  label: "The tools I build with",
  hint: "Your keyboard works too",
  dial: "Next technology",
  sound: "Sound",
  families: "Highlight a family",
};

/** Marks with more than one colour are drawn as they are, never tinted. */
const pictures: Partial<Record<Tool, string>> = {
  javascript: "/tools/javascript.svg",
  playwright: "/tools/playwright.svg",
  codex: "/tools/codex.svg",
  t3: "/tools/t3.png",
};
export const isPicture = (key: Tool) => key in pictures;
export function iconPath(key: Tool) {
  return pictures[key] ?? "/tools/" + key + ".svg";
}
