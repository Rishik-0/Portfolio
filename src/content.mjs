export const profile = {
  name: 'Rishik Raj P',
  descriptor: 'A computer science student exploring systems and machine learning.',
  intro: 'From a command at the prompt to a tap on a screen, I’m interested in the steps in between.',
  about: "I'm a computer science student interested in how systems work and how machines learn. I explore these interests by building software, experimenting with new ideas and working on projects that challenge me.",
  degree: 'B.Tech in Computer Science',
  university: 'Amrita Vishwa Vidyapeetham',
  campus: 'Amritapuri Campus',
  email: 'rshikrz0007@gmail.com',
  github: 'https://github.com/Rishik-0',
  linkedin: 'https://www.linkedin.com/in/rishik-raj-899709378/',
};
const curriculum = 'https://github.com/Rishik-0/amfoss-curriculum/tree/main';

const step = (title, description) => ({ title, description });

export const projects = [
  {
    id: 'auranr', title: 'AuraNR', summary: 'An experimental Android project for understanding network conditions and evaluating ways to improve a connection.',
    art: 'An illustrated Android phone surrounded by dotted radio contours.',
    feature: { title: 'What can a phone see?', label: 'Conceptual diagnostic flow', steps: [
      step('Measure', 'Read the network signals Android exposes to the app.'),
      step('Recommend', 'Explore advice that adapts to the readings and current connection.'),
      step('Verify', 'Compare readings before and after a suggested change to see whether it helped.'),
    ] },
    sections: {
      Problem: 'Connection problems are hard to diagnose when the available readings lack context.',
      Product: 'AuraNR explores phone-side diagnostics and recommendations that help someone decide what to try next.',
      'Engineering approach': 'The project uses Kotlin and Jetpack Compose. Its experimental workflow connects network measurements, adaptive recommendations and follow-up verification.',
      'Challenges and decisions': 'Device hardware, Android versions and permissions affect which readings are available. A recommendation needs to account for missing signals and changing conditions.',
      Validation: 'The verification step is part of the proposed workflow. This case study contains no published device tests or measured improvements.',
      Limitations: 'Phone-side readings provide a device-specific view. The artwork illustrates the concept. Product screenshots and public source are currently unavailable.',
    },
    technologies: ['Kotlin', 'Jetpack Compose', 'Android network APIs'],
  },
  {
    id: 'melofi', title: 'MeloFi', summary: 'A music experience built for the web and Android, exploring playback and interface design across platforms.',
    art: 'Dotted headphones and a record surrounded by bands of sound.',
    feature: { title: 'Two interfaces for the same idea', label: 'Web and Android implementations', steps: [
      step('Web', 'A music interface for the browser.'),
      step('Android', 'A separate app designed around Android conventions.'),
    ] },
    sections: {
      Problem: 'How should a playback interface adapt between a browser and an Android app?',
      Product: 'MeloFi is a pair of music-interface exercises built for two platforms.',
      'Engineering approach': 'I built the browser and Android implementations separately as curriculum exercises.',
      'Challenges and decisions': 'Separate implementations made space to learn each platform’s conventions and added a second codebase to maintain.',
      Validation: 'Both implementations can be inspected in the linked curriculum source.',
      Limitations: 'The illustration represents the project concept. This case study documents the implementations and their scope.',
    },
    technologies: ['React', 'JavaScript', 'Kotlin', 'Jetpack Compose'],
    links: [['Web source', curriculum + '/task-06/frontend/melofi-new'], ['Android source', curriculum + '/task-07/Melofiapp']],
  },
  {
    id: 'unix-shell', title: 'UNIX Shell', summary: 'A command-line shell built in C to explore how operating systems execute commands and manage processes.',
    art: 'A dithered CRT terminal showing the shell prompt and the ls command.',
    feature: { title: 'From Enter to a process', label: 'Command execution path', steps: [
      step('Readline', 'Reads the command and arguments.'),
      step('Built-in or external', 'The shell handles cd and exit itself.'),
      step('fork and execvp', 'For an external command, the child runs the program.'),
    ] },
    sections: {
      Problem: 'Understand what happens between typing a command and running a process.',
      Product: 'An educational command-line shell with built-ins and basic foreground and background execution.',
      'Engineering approach': 'Readline handles input. The shell handles cd and exit directly and uses fork and execvp to run external programs.',
      'Challenges and decisions': 'Space-delimited parsing keeps the implementation approachable and limits the syntax it accepts.',
      Validation: 'The C source documents the execution paths. The browser walkthrough simulates built-ins with a sample filesystem.',
      Limitations: 'Quoting, pipelines and full job control are outside the project’s scope.',
    },
    technologies: ['C', 'GNU Readline', 'POSIX process APIs'],
    demo: ['Browser walkthrough', '#shell-title'],
    links: [['C source', curriculum + '/task-08']],
  },
  {
    id: 'portfolio', title: 'Portfolio', summary: 'An interactive exploration of particle motion, real-time rendering and scroll-driven storytelling.',
    art: 'A miniature browser displaying the Western Ghats and the portfolio’s dotted wordmark.',
    feature: { title: 'From grayscale to dots', label: 'The artwork pipeline', steps: [
      step('Sample luminance', 'The renderer reads the grayscale artwork.'),
      step('Place circular dots', 'Local tone sets each dot’s size and opacity.'),
      step('Draw the current scene', 'One WebGL stage renders the visible artwork.'),
    ] },
    sections: {
      Problem: 'Give a portfolio an expressive visual sequence while keeping the writing and project links easy to reach.',
      Product: 'A five-chapter portfolio with a continuous scroll timeline and independently linkable project pages.',
      'Engineering approach': 'Static HTML holds the content. TypeScript and one WebGL renderer map native scroll position to terrain, lettering and project transitions.',
      'Challenges and decisions': 'The renderer caps resolution, lowers drawing density when needed, and uses still artwork for graphics failures or reduced motion.',
      Validation: 'The interactive halftone demo compares the source artwork with its dotted representation and exposes spacing and contrast controls.',
      Limitations: 'Rendering quality depends on the browser and GPU. The demo isolates the halftone technique from the full timeline.',
    },
    technologies: ['TypeScript', 'WebGL 2', 'GLSL', 'Vite'],
    demo: ['Halftone demo', '#proof-title'],
    links: [['Repository', profile.github + '/Portfolio-UID']],
  },
];

export const technologies = [
  ['Python', 'JavaScript', 'Java', 'C', 'C++'],
  ['React', 'HTML', 'CSS', 'Flask', 'Vercel'],
  ['Kotlin', 'Jetpack Compose', 'Linux', 'Git', 'GitHub'],
  ['NumPy', 'Google Colab', 'MySQL', 'Figma', 'Canva'],
];

export const interests = [
  ['Machine Learning', 'Neural Networks', 'Algorithms', 'Data Structures'],
  ['Systems Programming', 'Software Engineering', 'Creative Coding', 'Android Development'],
];

export const studies = [
  { id: 'sorting', title: 'Programming', tools: 'C · C++ · Python', text: 'A sorting study arranges a field of values into ascending columns.' },
  { id: 'memory', title: 'Software Systems', tools: 'C · UNIX', text: 'Memory blocks illustrate how a program can organize neighboring addresses.' },
  { id: 'interface', title: 'Web & Mobile', tools: 'HTML · CSS · JavaScript · Kotlin', text: 'Interface elements assemble into a layout with a shared reading order.' },
  { id: 'clusters', title: 'Machine Learning', tools: 'Currently learning · Python', text: 'A synthetic point cloud illustrates how nearby samples can form clusters.' },
];
