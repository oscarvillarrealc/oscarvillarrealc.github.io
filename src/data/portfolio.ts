// Contenido del portafolio, separado del diseño. La versión moderna (src/pages/modern.astro) tiene su propia copia de los textos.
export type Text = string | { en: string; es: string };

export interface Project {
  id: string;
  name: Text;
  links: { label: string; href: string }[];
  date?: Text;
  label: Text;
  body: { en: string[]; es: string[] };
  tags: string[];
}

export const contact = {
  email: 'oscar@villarrealc.com',
  linkedin: 'https://www.linkedin.com/in/oscarvillarrealc/',
  github: 'https://github.com/oscarvillarrealc',
  cv: '/Oscar%20Villarreal%20Chaccourt%20CV.pdf',
};

export const intro = {
  role: { en: 'Cloud & Full Stack Engineer', es: 'Ingeniero Cloud y Full Stack' },
  desc: {
    en: "I build multi-tenant SaaS platforms, cloud infrastructure, and the occasional side project that's more fun than it needs to be.",
    es: 'Construyo plataformas SaaS multi-tenant e infraestructura en la nube, y de vez en cuando algún proyecto personal solo por gusto.',
  },
};

const vago = { en: 'Industrias Vago México · Full Stack Developer', es: 'Industrias Vago México · Desarrollador Full Stack' };

export const projects: Project[] = [
  {
    id: 'aindez',
    name: 'Aindez',
    links: [{ label: 'aindez.ai', href: 'https://aindez.ai' }],
    date: { en: 'Oct 2025 – Nov 2026', es: 'Oct 2025 – nov 2026' },
    label: { en: 'Cloud Engineer', es: 'Ingeniero Cloud' },
    body: {
      en: [
        "Aindez is an AI-native platform for managing workforce operations: an AI agent layer (Agno, orchestrating Claude/OpenAI/Gemini) connects HCM, ATS, and ERP systems (Humand, HiringRoom, Teamtailor, Alegra) into one place, driving chat-based workflows, scheduled routines, and knowledge-base Q&A over each org's data.",
        'My role: designed and built the multi-tenant system architecture (Terraform + Cloud Build provisioning on GCP, giving every organization its own isolated Cloud Run service and Cloud SQL instance), plus most of the third-party integrations, GCS-based image/file storage with signed URLs, a Go CLI for interacting with the platform from the terminal (login, org switching, schema import/export, integrations, routines), and UI work throughout the app.',
      ],
      es: [
        'Aindez es una plataforma nativa en IA para gestionar la operación de tu equipo: una capa de agentes de IA (Agno, orquestando Claude/OpenAI/Gemini) conecta sistemas de HCM, ATS y ERP (Humand, HiringRoom, Teamtailor, Alegra) en un solo lugar, impulsando flujos por chat, rutinas programadas y respuestas tipo Q&A sobre los datos de cada organización.',
        'Mi rol: diseñé y construí la arquitectura multi-tenant del sistema (aprovisionamiento con Terraform y Cloud Build en GCP, dando a cada organización su propio servicio en Cloud Run e instancia de Cloud SQL), además de la mayoría de las integraciones con terceros, almacenamiento de imágenes/archivos en GCS con URLs firmadas, un CLI en Go para interactuar con la plataforma desde la terminal (login, cambio de organización, import/export de esquemas, integraciones, rutinas), y trabajo de UI en varias partes de la app.',
      ],
    },
    tags: ['Django', 'FastAPI', 'React', 'TypeScript', 'TanStack Router', 'Go', 'Terraform', 'Cloud Build', 'Cloud Run', 'Cloud SQL', 'GCS', 'Docker', 'WorkOS', 'PostgreSQL', 'Redis'],
  },
  {
    id: 'vazel',
    name: 'VAZEL / Total Seals',
    links: [
      { label: 'vazel.com', href: 'https://vazel.com' },
      { label: 'total-seals.com', href: 'https://total-seals.com' },
    ],
    date: { en: 'Apr 2025 – Present', es: 'Abr 2025 – Presente' },
    label: vago,
    body: {
      en: ['Solo-designed and built this e-commerce and CRM platform for Industrias Vago México, the industrial mechanical seals company that owns both brands, end to end: backend, frontend, infrastructure, and integrations. Features an AI-powered sales assistant (Vertex AI / Dialogflow CX), product catalog with media storage on GCS, and a Filament admin panel with lead tracking.'],
      es: ['Diseñé y construí esta plataforma de e-commerce y CRM yo solo, de principio a fin: backend, frontend, infraestructura e integraciones, para Industrias Vago México, la empresa de sellos mecánicos industriales dueña de ambas marcas. Incluye un asistente de ventas con IA (Vertex AI / Dialogflow CX), catálogo de productos con almacenamiento en GCS, y panel de administración en Filament con seguimiento de leads.'],
    },
    tags: ['Laravel', 'Blade', 'Filament', 'Cloud Build', 'Cloud SQL', 'GCS', 'PostgreSQL', 'Docker', 'Vertex AI', 'Dialogflow CX', 'Redis'],
  },
  {
    id: 'mobile',
    name: { en: 'Mobile apps', es: 'Apps móviles' },
    links: [
      { label: 'VAZEL Mobile', href: 'https://apps.apple.com/mx/app/vazel-sellos-mec%C3%A1nicos/id6811775156' },
      { label: 'Total Seals Mobile', href: 'https://apps.apple.com/mx/app/total-seals/id6813699025' },
    ],
    date: { en: 'Apr 2025 – Present', es: 'Abr 2025 – Presente' },
    label: vago,
    body: {
      en: ['React Native mobile companion apps for the VAZEL and Total Seals platforms. Let field sales reps browse the product catalog, manage leads, and interact with the AI sales assistant from their phone.'],
      es: ['Apps móviles en React Native complementarias a las plataformas VAZEL y Total Seals. Permiten a los representantes de ventas consultar el catálogo de productos, gestionar leads e interactuar con el asistente de ventas con IA desde su teléfono.'],
    },
    tags: ['React Native', 'TypeScript'],
  },
  {
    id: 'portfolio',
    name: { en: 'Personal Portfolio', es: 'Portafolio Personal' },
    links: [],
    label: 'Personal',
    body: {
      en: ['Personal portfolio and blog. Built with Astro for static generation, Astro View Transitions for smooth client-side navigation, and content collections for the blog. Deployed via GitHub Actions to GitHub Pages.'],
      es: ['Portafolio personal y blog. Construido con Astro para generación estática, Astro View Transitions para navegación fluida del lado del cliente y colecciones de contenido para el blog. Desplegado vía GitHub Actions en GitHub Pages.'],
    },
    tags: ['Astro', 'TypeScript', 'GitHub Pages'],
  },
];

export const stack: { name: Text; items: string[] }[] = [
  { name: 'Backend', items: ['Django', 'FastAPI', 'Laravel', 'Go', 'PostgreSQL', 'MySQL', 'Redis'] },
  { name: 'Frontend', items: ['React', 'React Native', 'TypeScript', 'TanStack Router', 'Tailwind CSS'] },
  { name: { en: 'Infrastructure', es: 'Infraestructura' }, items: ['Linux', 'Git', 'GitHub', 'Docker', 'Terraform', 'GCP', 'Cloud Run', 'Cloud SQL', 'Cloud Build', 'GCS'] },
  { name: { en: 'Services', es: 'Servicios' }, items: ['WorkOS', 'Vertex AI', 'Dialogflow CX'] },
  { name: { en: 'Currently Learning', es: 'Aprendiendo Actualmente' }, items: ['Kubernetes', 'Prometheus', 'Grafana'] },
];

export const languages = [
  { name: { en: 'Spanish', es: 'Español' }, level: { en: 'Native', es: 'Nativo' }, score: 5 },
  { name: { en: 'English', es: 'Inglés' }, level: { en: 'Full Professional Proficiency', es: 'Dominio profesional pleno' }, score: 4 },
  { name: { en: 'French', es: 'Francés' }, level: { en: 'Elementary Proficiency', es: 'Conocimientos básicos' }, score: 2 },
];

export const education = {
  degree: { en: 'B.S. in Computer Science and Technology', es: 'Ingeniero en Tecnologías Computacionales' },
  school: 'Universidad de Monterrey (UDEM)',
  period: { en: 'Aug 2019 – Dec 2024', es: 'Ago 2019 – dic 2024' },
};

export const certifications = [
  { name: 'Google Cloud Certified – Associate Cloud Engineer', issuer: 'Google Cloud', status: { en: 'Studying now · Target: Mar 2027', es: 'Estudiando actualmente · Meta: Mar 2027' } },
  { name: 'HashiCorp Certified: Terraform Associate', issuer: 'HashiCorp', status: { en: 'Studying now · Target: Mar 2027', es: 'Estudiando actualmente · Meta: Mar 2027' } },
];

// {years} se calcula en build con yearsOfExperience().
export const about = {
  en: [
    'I studied Computer Science at UDEM in Monterrey, Mexico, and have around {years} years of professional experience. I got into programming in high school messing around with TI calculators, and never really stopped. These days I lean toward systems design and architecture, and I\'m spending time filling in gaps in algorithms and formal CS theory.',
    'Outside of code: I play guitar, bass, keys, and sing, mostly recording original music at home, with a soft spot for The Beatles and The Strokes. I cook and stay active.',
  ],
  es: [
    'Estudié Ingeniería en Tecnologías Computacionales en la UDEM, en Monterrey, México, y llevo alrededor de {years} años de experiencia profesional. Empecé a programar en la prepa, trasteando con calculadoras TI, y de ahí no paré. Hoy en día me inclino por el diseño de sistemas y la arquitectura, y le estoy dedicando tiempo a reforzar algoritmos y teoría formal de CS.',
    'Fuera del código: toco guitarra, bajo, teclados y canto, principalmente grabando música original en casa, con especial cariño por The Beatles y The Strokes. Cocino, y me mantengo activo.',
  ],
};

// Misma fórmula que la home: tiempo completo desde abril 2025 + 4 meses de prácticas.
export function yearsOfExperience(now = new Date()) {
  const months = (now.getFullYear() - 2025) * 12 + (now.getMonth() - 3) + 4;
  return (Math.round((months / 12) * 2) / 2).toFixed(1).replace(/\.0$/, '');
}
