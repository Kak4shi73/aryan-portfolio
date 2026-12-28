/**
 * Everything the guide says, with the second at which each word starts and ends
 * in its recording. Written by scripts/guide-voice.mjs from the script in the
 * guide's brief: edit it there, not here.
 *
 * A key's line has the key's own id, except GitHub, which is also a section:
 * its key is "github-key". `keyLine` knows.
 */
// prettier-ignore
export const lines = {
  hello: {
    text: "Hey, I'm Aryan. Welcome to my portfolio. Want me to show you around?",
    words: [[0.03,0.58],[0.66,0.74],[0.82,1.62],[1.78,1.94],[1.98,2.02],[2.1,2.18],[2.26,3.3],[3.38,3.46],[3.5,3.54],[3.62,3.7],[3.78,3.86],[3.9,3.94],[4.02,4.54]],
    src: "/guide/voice/hello.mp3",
  },
  yes: {
    text: "Great. Scroll wherever you like. Tap anything, and I'll walk over.",
    words: [[0.03,0.69],[0.89,1.29],[1.45,1.69],[1.77,1.85],[1.93,2.45],[2.65,2.89],[3.13,3.41],[3.45,3.53],[3.57,3.69],[3.77,3.93],[4.01,4.46]],
    src: "/guide/voice/yes.mp3",
  },
  no: {
    text: "No problem. I'll be right here if you need me.",
    words: [[0.03,0.17],[0.25,0.85],[1.05,1.21],[1.29,1.37],[1.45,1.69],[1.81,1.93],[2.01,2.09],[2.13,2.17],[2.25,2.41],[2.49,2.71]],
    src: "/guide/voice/no.mp3",
  },
  back: {
    text: "Good to see you again. Where should we start?",
    words: [[0.03,0.26],[0.3,0.34],[0.42,0.5],[0.58,0.66],[0.74,1.38],[1.62,1.78],[1.86,2.02],[2.06,2.1],[2.18,2.77]],
    src: "/guide/voice/back.mp3",
  },
  unsure: {
    text: "Did you mean this one?",
    words: [[0.03,0.25],[0.29,0.33],[0.41,0.65],[0.81,0.97],[1.05,1.48]],
    src: "/guide/voice/unsure.mp3",
  },
  sorry: {
    text: "Sorry, my mistake. Tap the one you want.",
    words: [[0.03,0.65],[0.73,0.81],[0.89,1.37],[1.85,2.09],[2.13,2.17],[2.25,2.41],[2.49,2.57],[2.65,3.18]],
    src: "/guide/voice/sorry.mp3",
  },
  hero: {
    text: "I'm twenty-one, and I live in New Delhi. I build for the web, and I have a soft spot for motion design.",
    words: [[0.03,0.17],[0.33,1.05],[1.13,1.21],[1.25,1.29],[1.37,1.45],[1.53,1.61],[1.69,1.77],[1.85,2.65],[2.69,2.73],[2.81,2.97],[3.05,3.13],[3.17,3.21],[3.29,3.85],[4.01,4.17],[4.33,4.41],[4.49,4.57],[4.65,4.73],[4.81,5.05],[5.21,5.37],[5.45,5.53],[5.69,5.85],[6.09,6.44]],
    src: "/guide/voice/hero.mp3",
  },
  "hero-game": {
    text: "See the cat on the trail? Press play and jump over the mushrooms. I'll wait.",
    words: [[0.03,0.17],[0.25,0.33],[0.41,0.57],[0.61,0.65],[0.73,0.77],[0.81,1.41],[1.61,1.85],[1.93,2.25],[2.33,2.49],[2.57,2.81],[2.89,2.97],[3.01,3.05],[3.13,4.01],[4.05,4.17],[4.33,4.63]],
    src: "/guide/voice/hero-game.mp3",
  },
  work: {
    text: "This is BypassWriter. I built it on my own. You bring an AI draft, and it helps you rewrite it in your own voice.",
    words: [[0.03,0.17],[0.25,0.33],[0.41,1.69],[1.73,1.77],[1.85,2.01],[2.05,2.09],[2.17,2.25],[2.33,2.41],[2.49,2.97],[3.21,3.37],[3.45,3.53],[3.61,3.69],[3.77,4.01],[4.09,4.73],[4.85,4.97],[5.05,5.13],[5.21,5.45],[5.49,5.53],[5.69,6.09],[6.17,6.25],[6.33,6.41],[6.53,6.65],[6.73,6.89],[6.97,7.61]],
    src: "/guide/voice/work.mp3",
  },
  github: {
    text: "Every mountain here is one week of my work. The taller the peak, the busier the week. That flag marks my biggest one.",
    words: [[0.03,0.34],[0.42,0.82],[0.9,1.22],[1.38,1.54],[1.7,1.86],[1.94,2.1],[2.18,2.26],[2.34,2.42],[2.5,2.9],[3.38,3.42],[3.46,3.78],[3.82,3.86],[3.94,4.5],[4.58,4.66],[4.74,5.06],[5.14,5.22],[5.38,5.7],[6.26,6.42],[6.5,6.82],[6.9,7.14],[7.22,7.46],[7.54,7.86],[7.94,8.33]],
    src: "/guide/voice/github.mp3",
  },
  "github-week": {
    text: "That's one week of mine. Its seven days are hanging in the lake below.",
    words: [[0.03,0.32],[0.48,0.64],[0.72,0.88],[0.96,1.04],[1.12,1.52],[1.92,2.16],[2.24,2.48],[2.56,2.88],[2.96,3.04],[3.12,3.44],[3.48,3.52],[3.6,3.64],[3.68,3.92],[4,4.57]],
    src: "/guide/voice/github-week.mp3",
  },
  stack: {
    text: "This keyboard is everything I build with. Tap a key. I'll walk over and tell you how I use it.",
    words: [[0.03,0.21],[0.29,0.69],[0.77,1.01],[1.09,1.57],[1.65,1.73],[1.85,1.97],[2.13,2.49],[2.69,2.85],[2.93,2.97],[3.01,3.53],[3.81,3.97],[4.09,4.21],[4.37,4.53],[4.61,4.69],[4.77,4.93],[5.01,5.09],[5.17,5.25],[5.33,5.41],[5.49,5.57],[5.65,6.01]],
    src: "/guide/voice/stack.mp3",
  },
  workflow: {
    text: "This is how I get a project made. I approve the plan, direct three agents, make my own edits, then ship it.",
    words: [[0.03,0.26],[0.3,0.34],[0.42,0.58],[0.66,0.74],[0.78,0.82],[0.9,0.94],[0.98,1.3],[1.38,2.1],[2.14,2.18],[2.34,2.5],[2.58,2.66],[2.86,3.38],[3.54,3.7],[3.82,3.94],[4.18,4.82],[4.9,5.06],[5.14,5.22],[5.3,5.38],[5.46,6.18],[6.3,6.42],[6.5,6.66],[6.74,7.06]],
    src: "/guide/voice/workflow.mp3",
  },
  education: {
    text: "I studied maths first, and now I'm doing an MBA. I started coding after Class 12, when I bought my MacBook.",
    words: [[0.03,0.17],[0.25,0.49],[0.65,0.97],[1.05,1.69],[1.81,1.93],[2.01,2.17],[2.25,2.33],[2.41,2.57],[2.61,2.65],[2.73,3.49],[3.77,3.85],[4.05,4.25],[4.45,4.65],[4.77,4.89],[4.97,5.21],[5.29,6.01],[6.05,6.09],[6.17,6.25],[6.29,6.41],[6.49,6.57],[6.65,7.32]],
    src: "/guide/voice/education.mp3",
  },
  contact: {
    text: "That's the end of the trail. If you enjoyed the walk, say hello. I'd love to hear from you.",
    words: [[0.03,0.32],[0.36,0.4],[0.48,0.56],[0.64,0.68],[0.72,0.76],[0.8,1.28],[1.68,1.76],[1.84,1.88],[1.92,2.24],[2.28,2.32],[2.4,2.96],[3.04,3.12],[3.32,3.6],[3.92,4.16],[4.32,4.48],[4.56,4.64],[4.72,4.8],[4.88,5.04],[5.12,5.39]],
    src: "/guide/voice/contact.mp3",
  },
  "work-link": {
    text: "That link opens the site.",
    words: [[0.03,0.27],[0.35,0.67],[0.83,1.15],[1.23,1.31],[1.55,1.97]],
    src: "/guide/voice/work-link.mp3",
  },
  "workflow-plan": {
    text: "First, the plan. Nothing gets built until I approve it.",
    words: [[0.03,0.71],[0.75,0.79],[0.87,1.35],[1.91,2.23],[2.31,2.47],[2.55,2.87],[3.03,3.35],[3.51,3.67],[3.87,4.07],[4.15,4.51]],
    src: "/guide/voice/workflow-plan.mp3",
  },
  "workflow-agents": {
    text: "Three agents at once. One on design, one on code, one on data.",
    words: [[0.03,0.35],[0.43,0.83],[0.91,0.99],[1.15,1.79],[2.03,2.11],[2.19,2.27],[2.55,3.15],[3.23,3.31],[3.35,3.39],[3.55,4.27],[4.35,4.43],[4.47,4.51],[4.59,5.18]],
    src: "/guide/voice/workflow-agents.mp3",
  },
  "workflow-edit": {
    text: "This part is me. I rewrite the headline myself.",
    words: [[0.03,0.26],[0.34,0.58],[0.66,0.74],[0.82,1.38],[1.62,1.78],[1.86,2.26],[2.3,2.34],[2.54,2.74],[2.86,3.56]],
    src: "/guide/voice/workflow-edit.mp3",
  },
  "workflow-ship": {
    text: "I check everything first. Then I deploy.",
    words: [[0.03,0.16],[0.24,0.48],[0.64,1.12],[1.2,1.84],[2.08,2.32],[2.4,2.48],[2.56,3.13]],
    src: "/guide/voice/workflow-ship.mp3",
  },
  "education-mba": {
    text: "I'm doing my MBA right now.",
    words: [[0.03,0.17],[0.29,0.41],[0.53,0.65],[0.73,1.13],[1.21,1.37],[1.45,1.88]],
    src: "/guide/voice/education-mba.mp3",
  },
  "education-bsc": {
    text: "I finished my B.Sc. in Mathematics in 2025, in Kanpur.",
    words: [[0.03,0.17],[0.33,0.49],[0.57,0.73],[0.81,1.21],[1.29,1.37],[1.45,2.17],[2.25,2.41],[2.49,3.77],[3.81,3.85],[3.93,4.6]],
    src: "/guide/voice/education-bsc.mp3",
  },
  "education-school": {
    text: "In Class 12, I took physics, chemistry and maths. I started coding right after.",
    words: [[0.03,0.17],[0.33,0.49],[0.57,1.13],[1.21,1.29],[1.37,1.53],[1.61,2.25],[2.53,2.81],[2.89,2.97],[3.05,3.93],[4.01,4.09],[4.29,4.49],[4.69,4.89],[4.97,5.21],[5.29,5.8]],
    src: "/guide/voice/education-school.mp3",
  },
  "contact-mail": {
    text: "Email is the quickest way to reach me.",
    words: [[0.03,0.47],[0.55,0.63],[0.71,0.87],[0.91,1.27],[1.35,1.51],[1.55,1.59],[1.67,1.91],[2.03,2.33]],
    src: "/guide/voice/contact-mail.mp3",
  },
  "contact-cat": {
    text: "She has the best view on this whole page.",
    words: [[0.03,0.25],[0.37,0.49],[0.53,0.57],[0.81,1.13],[1.29,1.53],[1.61,1.69],[1.77,1.85],[2.01,2.25],[2.33,2.97]],
    src: "/guide/voice/contact-cat.mp3",
  },
  "family-interface": {
    text: "The pale keys are the interface. Everything you see and touch.",
    words: [[0.03,0.14],[0.22,0.46],[0.54,0.94],[1.02,1.1],[1.14,1.18],[1.26,2.14],[2.38,2.78],[2.9,3.02],[3.1,3.5],[3.54,3.58],[3.74,4.35]],
    src: "/guide/voice/family-interface.mp3",
  },
  "family-backend": {
    text: "The dark keys are the backend. Data, accounts and payments.",
    words: [[0.03,0.15],[0.23,0.47],[0.55,0.87],[0.95,1.03],[1.11,1.19],[1.27,2.07],[2.31,2.79],[3.03,3.59],[3.67,3.75],[3.91,4.62]],
    src: "/guide/voice/family-backend.mp3",
  },
  "family-motion": {
    text: "The orange keys are motion. This is the part I enjoy most.",
    words: [[0.03,0.16],[0.24,0.56],[0.64,0.96],[1.04,1.2],[1.28,1.84],[2.32,2.4],[2.48,2.56],[2.64,2.72],[2.84,2.96],[3.04,3.12],[3.2,3.52],[3.68,4.33]],
    src: "/guide/voice/family-motion.mp3",
  },
  "family-delivery": {
    text: "The blue keys are how I test my work and ship it.",
    words: [[0.03,0.16],[0.28,0.4],[0.48,0.8],[0.88,1.04],[1.12,1.28],[1.36,1.52],[1.68,1.84],[1.92,2.08],[2.24,2.4],[2.48,2.56],[2.72,2.88],[2.96,3.33]],
    src: "/guide/voice/family-delivery.mp3",
  },
  "family-agents": {
    text: "The sand keys are the AI agents I work with.",
    words: [[0.03,0.15],[0.23,0.47],[0.55,0.95],[1.03,1.19],[1.23,1.27],[1.43,1.75],[1.83,2.23],[2.31,2.39],[2.47,2.71],[2.87,3.2]],
    src: "/guide/voice/family-agents.mp3",
  },
  typescript: {
    text: "TypeScript is JavaScript with safety checks. I use it to catch mistakes before you ever see them.",
    words: [[0.03,0.6],[0.68,0.84],[0.92,1.64],[1.72,1.8],[1.88,2.2],[2.28,2.76],[3.24,3.32],[3.4,3.56],[3.6,3.64],[3.72,3.8],[3.92,4.04],[4.2,4.6],[4.68,5],[5.16,5.4],[5.48,5.64],[5.72,5.88],[5.96,6.29]],
    src: "/guide/voice/typescript.mp3",
  },
  javascript: {
    text: "JavaScript brings a page to life. I use it for whatever happens when you tap, scroll or type.",
    words: [[0.03,0.66],[0.82,1.06],[1.1,1.14],[1.22,1.46],[1.54,1.62],[1.7,2.18],[2.58,2.66],[2.74,2.9],[2.98,3.06],[3.14,3.3],[3.5,3.7],[3.78,4.18],[4.26,4.34],[4.42,4.58],[4.78,5.22],[5.46,5.7],[5.94,6.02],[6.1,6.58]],
    src: "/guide/voice/javascript.mp3",
  },
  html5: {
    text: "HTML is the skeleton of a page. I keep mine clean, so it still reads well without the styling.",
    words: [[0.03,0.89],[0.97,1.05],[1.13,1.21],[1.29,1.77],[1.81,1.85],[1.93,1.97],[2.01,2.65],[2.89,2.97],[3.05,3.21],[3.29,3.53],[3.73,4.17],[4.25,4.33],[4.41,4.49],[4.61,4.73],[4.81,5.05],[5.13,5.37],[5.53,5.69],[5.73,5.77],[5.89,6.45]],
    src: "/guide/voice/html5.mp3",
  },
  css: {
    text: "With CSS, I control how a page looks and moves. The depth on this key, right under my boots? That's CSS.",
    words: [[0.03,0.15],[0.17,0.97],[1.29,1.37],[1.45,1.77],[1.85,1.93],[2.01,2.09],[2.25,2.41],[2.49,2.81],[2.89,2.97],[3.13,3.81],[4.01,4.09],[4.17,4.41],[4.45,4.49],[4.57,4.65],[4.73,5.21],[5.29,5.45],[5.57,5.69],[5.77,5.85],[5.89,6.45],[6.65,6.89],[6.97,7.77]],
    src: "/guide/voice/css.mp3",
  },
  react: {
    text: "In React, I build interfaces out of small, reusable parts. This whole keyboard is one of them.",
    words: [[0.03,0.14],[0.22,0.94],[1.02,1.1],[1.22,1.34],[1.42,2.06],[2.14,2.22],[2.3,2.38],[2.46,3.1],[3.22,3.74],[3.82,4.7],[4.78,4.86],[4.98,5.1],[5.26,5.74],[5.82,5.98],[6.06,6.14],[6.18,6.22],[6.3,6.62]],
    src: "/guide/voice/react.mp3",
  },
  nextdotjs: {
    text: "With Next.js, I build the pages and the server side of a site in one app.",
    words: [[0.03,0.22],[0.34,1.26],[1.3,1.34],[1.42,1.66],[1.7,1.74],[1.82,2.3],[2.38,2.54],[2.62,2.7],[2.78,3.02],[3.1,3.26],[3.3,3.34],[3.42,3.46],[3.5,3.9],[3.98,4.14],[4.22,4.38],[4.54,5.02]],
    src: "/guide/voice/nextdotjs.mp3",
  },
  tailwindcss: {
    text: "With Tailwind, I can style a layout quickly and make it fit any screen.",
    words: [[0.03,0.22],[0.38,1.02],[1.06,1.1],[1.18,1.26],[1.34,1.66],[1.7,1.74],[1.94,2.14],[2.22,2.78],[2.86,2.94],[3.02,3.1],[3.18,3.26],[3.34,3.58],[3.66,3.82],[3.98,4.53]],
    src: "/guide/voice/tailwindcss.mp3",
  },
  radixui: {
    text: "With Radix, I build menus and dialogs that everyone can use, even with just a keyboard.",
    words: [[0.03,0.16],[0.24,0.96],[1.04,1.12],[1.24,1.36],[1.44,1.84],[1.88,1.92],[2,2.56],[2.68,2.8],[2.96,3.36],[3.44,3.6],[3.68,4.32],[4.44,4.56],[4.64,4.72],[4.8,4.96],[5,5.04],[5.12,5.75]],
    src: "/guide/voice/radixui.mp3",
  },
  shadcnui: {
    text: "I start with shadcn components, then reshape them until they look like mine.",
    words: [[0.03,0.15],[0.31,0.47],[0.55,0.63],[0.71,1.43],[1.51,2.47],[2.59,2.71],[2.79,3.27],[3.35,3.59],[3.67,3.91],[3.99,4.07],[4.15,4.23],[4.31,4.47],[4.55,5.03]],
    src: "/guide/voice/shadcnui.mp3",
  },
  nodedotjs: {
    text: "With Node, I write server code and scripts in JavaScript.",
    words: [[0.03,0.22],[0.3,0.94],[1.02,1.1],[1.26,1.42],[1.58,1.74],[1.82,2.14],[2.22,2.3],[2.38,2.86],[2.94,3.02],[3.1,3.96]],
    src: "/guide/voice/nodedotjs.mp3",
  },
  python: {
    text: "I write small Python scripts to take care of repetitive jobs.",
    words: [[0.03,0.14],[0.26,0.38],[0.46,0.78],[0.86,1.26],[1.5,1.74],[1.82,1.9],[1.98,2.14],[2.22,2.3],[2.38,2.54],[2.62,3.1],[3.18,3.89]],
    src: "/guide/voice/python.mp3",
  },
  postgresql: {
    text: "With Postgres, I design database tables and write the queries that read them.",
    words: [[0.03,0.17],[0.25,1.13],[1.21,1.29],[1.49,1.69],[1.77,2.17],[2.25,2.73],[2.81,3.05],[3.13,3.37],[3.41,3.45],[3.53,3.93],[4.01,4.17],[4.29,4.41],[4.49,4.88]],
    src: "/guide/voice/postgresql.mp3",
  },
  supabase: {
    text: "With Supabase, I can set up a database, store an app's data, and read it back when it's needed.",
    words: [[0.03,0.17],[0.25,1.13],[1.17,1.21],[1.29,1.37],[1.45,1.53],[1.61,1.69],[1.73,1.77],[2.09,2.65],[2.73,2.97],[3.05,3.13],[3.21,3.37],[3.45,4.01],[4.13,4.25],[4.33,4.49],[4.57,4.65],[4.73,4.97],[5.05,5.13],[5.17,5.29],[5.49,5.88]],
    src: "/guide/voice/supabase.mp3",
  },
  clerk: {
    text: "With Clerk, I can add sign-up, login and user accounts to an app.",
    words: [[0.03,0.22],[0.26,0.94],[0.98,1.02],[1.1,1.26],[1.38,1.5],[1.58,2.3],[2.38,2.86],[2.94,3.18],[3.26,3.5],[3.58,3.98],[4.02,4.06],[4.14,4.22],[4.3,4.78]],
    src: "/guide/voice/clerk.mp3",
  },
  dodopayments: {
    text: "With Dodo Payments, I can add checkout and subscriptions, so an app can take payments.",
    words: [[0.03,0.23],[0.27,0.47],[0.55,1.19],[1.23,1.27],[1.35,1.51],[1.63,1.75],[1.83,2.31],[2.39,2.47],[2.55,3.59],[3.67,3.83],[3.91,3.99],[4.07,4.31],[4.39,4.55],[4.63,4.71],[4.79,5.44]],
    src: "/guide/voice/dodopayments.mp3",
  },
  git: {
    text: "I use Git to track every change I make. If something breaks, I can go back.",
    words: [[0.03,0.17],[0.29,0.41],[0.49,0.81],[0.89,0.97],[1.05,1.37],[1.45,1.77],[1.85,2.09],[2.17,2.25],[2.41,2.65],[3.05,3.13],[3.21,3.45],[3.53,4.25],[4.29,4.33],[4.41,4.49],[4.57,4.65],[4.73,5.2]],
    src: "/guide/voice/git.mp3",
  },
  "github-key": {
    text: "GitHub is where I keep my code. Every change I push is saved there, with its full history.",
    words: [[0.03,0.5],[0.58,0.66],[0.74,0.9],[0.98,1.06],[1.14,1.22],[1.3,1.46],[1.66,2.14],[2.42,2.66],[2.74,2.98],[3.06,3.14],[3.22,3.46],[3.54,3.7],[3.86,4.02],[4.14,4.5],[4.58,4.66],[4.78,4.9],[4.98,5.14],[5.22,5.85]],
    src: "/guide/voice/github-key.mp3",
  },
  gsap: {
    text: "With GSAP, I direct animations. What moves first, what follows, and what waits.",
    words: [[0.03,0.17],[0.25,1.05],[1.13,1.21],[1.41,1.61],[2.01,2.65],[2.89,3.05],[3.13,3.37],[3.45,4.09],[4.17,4.25],[4.41,5.13],[5.21,5.29],[5.37,5.45],[5.53,6.19]],
    src: "/guide/voice/gsap.mp3",
  },
  motion: {
    text: "With Motion, I give React components springs and gestures, so they feel natural to touch.",
    words: [[0.03,0.18],[0.26,0.98],[1.06,1.14],[1.22,1.38],[1.58,1.78],[1.86,2.34],[2.5,3.06],[3.14,3.22],[3.3,4.26],[4.34,4.42],[4.5,4.58],[4.7,4.82],[4.9,5.3],[5.38,5.46],[5.54,6.15]],
    src: "/guide/voice/motion.mp3",
  },
  remotion: {
    text: "With Remotion, I make videos by writing React code.",
    words: [[0.03,0.22],[0.34,1.1],[1.14,1.18],[1.26,1.42],[1.5,1.98],[2.06,2.14],[2.22,2.54],[2.62,3.02],[3.1,3.62]],
    src: "/guide/voice/remotion.mp3",
  },
  webgl: {
    text: "With WebGL, I can draw straight on the graphics chip. The lake, the cat, and even me.",
    words: [[0.03,0.14],[0.22,1.1],[1.18,1.26],[1.34,1.42],[1.54,1.66],[1.74,2.14],[2.18,2.22],[2.3,2.34],[2.38,2.78],[2.86,3.18],[3.58,3.62],[3.66,4.3],[4.34,4.38],[4.46,5.1],[5.22,5.34],[5.5,5.74],[5.82,6.24]],
    src: "/guide/voice/webgl.mp3",
  },
  playwright: {
    text: "With Playwright, I test a site in a real browser, clicking through it the way you would.",
    words: [[0.03,0.16],[0.24,1.04],[1.12,1.2],[1.28,1.52],[1.56,1.6],[1.76,1.92],[1.96,2],[2.08,2.16],[2.24,2.48],[2.56,3.36],[3.48,3.68],[3.76,3.92],[4,4.08],[4.12,4.16],[4.24,4.4],[4.48,4.64],[4.8,5.14]],
    src: "/guide/voice/playwright.mp3",
  },
  vitest: {
    text: "With Vitest, I write small, fast tests that check my logic.",
    words: [[0.03,0.23],[0.27,1.11],[1.15,1.19],[1.35,1.51],[1.75,2.23],[2.31,2.63],[2.71,3.19],[3.27,3.43],[3.55,3.67],[3.75,3.83],[4.07,4.48]],
    src: "/guide/voice/vitest.mp3",
  },
  vercel: {
    text: "I put my sites online with Vercel. I check a preview first, then ship it.",
    words: [[0.03,0.17],[0.25,0.33],[0.41,0.49],[0.57,0.89],[1.09,1.29],[1.37,1.45],[1.53,2.41],[2.45,2.49],[2.57,2.73],[2.77,2.81],[2.89,3.21],[3.41,3.93],[4.05,4.17],[4.25,4.41],[4.49,4.81]],
    src: "/guide/voice/vercel.mp3",
  },
  opencode: {
    text: "OpenCode is a coding agent in the terminal. I use it for quick rounds of changes.",
    words: [[0.03,0.65],[0.73,0.81],[0.89,0.97],[1.13,1.29],[1.37,1.69],[1.73,1.77],[1.85,1.89],[1.93,2.49],[2.97,3.05],[3.13,3.29],[3.33,3.37],[3.45,3.61],[3.69,3.85],[3.93,4.17],[4.21,4.25],[4.33,5.01]],
    src: "/guide/voice/opencode.mp3",
  },
  codex: {
    text: "Codex is OpenAI's coding agent. I pair with it to write code, and to check it.",
    words: [[0.03,0.46],[0.54,0.7],[0.78,1.5],[1.66,1.82],[1.9,2.54],[2.78,2.94],[3.02,3.18],[3.26,3.42],[3.5,3.58],[3.66,3.7],[3.74,3.98],[4.06,4.62],[4.74,4.86],[4.94,4.98],[5.02,5.26],[5.34,5.62]],
    src: "/guide/voice/codex.mp3",
  },
  openai: {
    text: "I use GPT to plan features and think through database decisions.",
    words: [[0.03,0.25],[0.37,0.49],[0.57,1.05],[1.13,1.21],[1.29,1.53],[1.61,2.25],[2.33,2.57],[2.73,2.89],[2.97,3.13],[3.21,3.61],[3.69,4.53]],
    src: "/guide/voice/openai.mp3",
  },
  claudecode: {
    text: "Claude Code is my main workspace. It's where I explore interface ideas.",
    words: [[0.03,0.3],[0.38,0.7],[0.78,0.94],[1.06,1.18],[1.26,1.42],[1.5,2.62],[2.66,2.78],[2.86,2.94],[3.02,3.1],[3.22,3.58],[3.66,4.14],[4.22,4.89]],
    src: "/guide/voice/claudecode.mp3",
  },
  claude: {
    text: "I use two Claude models. Opus for design, and Sonnet for everyday work.",
    words: [[0.03,0.17],[0.29,0.41],[0.57,0.73],[0.81,1.05],[1.13,1.81],[2.01,2.33],[2.41,2.49],[2.73,3.21],[3.33,3.45],[3.61,4.01],[4.09,4.25],[4.41,4.73],[4.81,5.28]],
    src: "/guide/voice/claude.mp3",
  },
  t3: {
    text: "T3 Code is another place where I work with coding agents.",
    words: [[0.03,0.4],[0.48,0.8],[0.88,1.12],[1.2,1.52],[1.6,1.92],[2,2.16],[2.24,2.32],[2.44,2.56],[2.64,2.72],[2.8,3.12],[3.2,3.89]],
    src: "/guide/voice/t3.mp3",
  },
  deepseek: {
    text: "DeepSeek is one of the coding models I use regularly.",
    words: [[0.03,0.67],[0.75,0.91],[0.99,1.07],[1.11,1.15],[1.23,1.31],[1.47,1.63],[1.71,2.11],[2.19,2.27],[2.35,2.51],[2.59,3.36]],
    src: "/guide/voice/deepseek.mp3",
  },
  hermesagent: {
    text: "You found the corner key. Hermes is my favourite agent. It learns skills, then puts them to work.",
    words: [[0.03,0.17],[0.29,0.41],[0.45,0.49],[0.57,0.89],[0.97,1.69],[1.77,2.17],[2.25,2.33],[2.41,2.65],[2.73,3.13],[3.37,4.01],[4.09,4.17],[4.25,4.49],[4.73,5.21],[5.29,5.37],[5.45,5.61],[5.69,5.77],[5.85,5.93],[6.01,6.5]],
    src: "/guide/voice/hermesagent.mp3",
  },
} as const;
export type LineId = keyof typeof lines;

/** The line for a tool on the keyboard. */
export function keyLine(tool: Exclude<LineId, "github-key">): LineId {
  return tool === "github" ? "github-key" : tool;
}
