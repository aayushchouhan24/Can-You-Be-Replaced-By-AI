import type { Skill } from "@/types";

export const skillsDatabase: Skill[] = [
  // FRONTEND
  {
    id: "react", name: "React", category: "Frontend",
    automationWeight: 0.55, humanDependency: 0.5, complexity: 0.6, repeatability: 0.5,
    children: [
      { id: "react-hooks", name: "React Hooks", category: "Frontend", automationWeight: 0.5, humanDependency: 0.5, complexity: 0.6, repeatability: 0.45 },
      { id: "react-state", name: "State Management", category: "Frontend", automationWeight: 0.45, humanDependency: 0.55, complexity: 0.65, repeatability: 0.4 },
      { id: "react-ssr", name: "Server Components", category: "Frontend", automationWeight: 0.4, humanDependency: 0.6, complexity: 0.7, repeatability: 0.35 },
    ],
  },
  {
    id: "vue", name: "Vue.js", category: "Frontend",
    automationWeight: 0.55, humanDependency: 0.5, complexity: 0.55, repeatability: 0.5,
  },
  {
    id: "angular", name: "Angular", category: "Frontend",
    automationWeight: 0.5, humanDependency: 0.5, complexity: 0.65, repeatability: 0.5,
  },
  {
    id: "nextjs", name: "Next.js", category: "Frontend",
    automationWeight: 0.45, humanDependency: 0.55, complexity: 0.7, repeatability: 0.4,
  },
  {
    id: "html-css", name: "HTML/CSS", category: "Frontend",
    automationWeight: 0.75, humanDependency: 0.3, complexity: 0.3, repeatability: 0.8,
    children: [
      { id: "responsive-design", name: "Responsive Design", category: "Frontend", automationWeight: 0.65, humanDependency: 0.4, complexity: 0.4, repeatability: 0.7 },
      { id: "css-animations", name: "CSS Animations", category: "Frontend", automationWeight: 0.5, humanDependency: 0.55, complexity: 0.5, repeatability: 0.5 },
    ],
  },
  {
    id: "threejs", name: "Three.js / WebGL", category: "Frontend",
    automationWeight: 0.2, humanDependency: 0.8, complexity: 0.85, repeatability: 0.2,
  },
  {
    id: "typescript", name: "TypeScript", category: "Frontend",
    automationWeight: 0.5, humanDependency: 0.55, complexity: 0.6, repeatability: 0.45,
  },
  // BACKEND
  {
    id: "nodejs", name: "Node.js", category: "Backend",
    automationWeight: 0.5, humanDependency: 0.55, complexity: 0.6, repeatability: 0.45,
    children: [
      { id: "express", name: "Express.js", category: "Backend", automationWeight: 0.6, humanDependency: 0.4, complexity: 0.4, repeatability: 0.65 },
      { id: "nestjs", name: "NestJS", category: "Backend", automationWeight: 0.45, humanDependency: 0.55, complexity: 0.7, repeatability: 0.4 },
    ],
  },
  {
    id: "python", name: "Python", category: "Backend",
    automationWeight: 0.55, humanDependency: 0.5, complexity: 0.5, repeatability: 0.5,
    children: [
      { id: "django", name: "Django", category: "Backend", automationWeight: 0.55, humanDependency: 0.45, complexity: 0.55, repeatability: 0.55 },
      { id: "fastapi", name: "FastAPI", category: "Backend", automationWeight: 0.5, humanDependency: 0.5, complexity: 0.55, repeatability: 0.5 },
    ],
  },
  {
    id: "java", name: "Java", category: "Backend",
    automationWeight: 0.45, humanDependency: 0.55, complexity: 0.65, repeatability: 0.45,
  },
  {
    id: "golang", name: "Go", category: "Backend",
    automationWeight: 0.4, humanDependency: 0.6, complexity: 0.65, repeatability: 0.4,
  },
  {
    id: "rust", name: "Rust", category: "Backend",
    automationWeight: 0.25, humanDependency: 0.75, complexity: 0.85, repeatability: 0.25,
  },
  {
    id: "api-design", name: "API Design", category: "Backend",
    automationWeight: 0.5, humanDependency: 0.6, complexity: 0.6, repeatability: 0.45,
  },
  // DATA & AI
  {
    id: "sql", name: "SQL / Databases", category: "Data",
    automationWeight: 0.65, humanDependency: 0.4, complexity: 0.5, repeatability: 0.7,
  },
  {
    id: "data-analysis", name: "Data Analysis", category: "Data",
    automationWeight: 0.7, humanDependency: 0.4, complexity: 0.5, repeatability: 0.65,
  },
  {
    id: "machine-learning", name: "Machine Learning", category: "Data",
    automationWeight: 0.35, humanDependency: 0.7, complexity: 0.85, repeatability: 0.3,
    children: [
      { id: "deep-learning", name: "Deep Learning", category: "Data", automationWeight: 0.3, humanDependency: 0.75, complexity: 0.9, repeatability: 0.25 },
      { id: "nlp", name: "NLP", category: "Data", automationWeight: 0.4, humanDependency: 0.65, complexity: 0.8, repeatability: 0.3 },
      { id: "computer-vision", name: "Computer Vision", category: "Data", automationWeight: 0.35, humanDependency: 0.7, complexity: 0.85, repeatability: 0.3 },
    ],
  },
  {
    id: "data-engineering", name: "Data Engineering", category: "Data",
    automationWeight: 0.55, humanDependency: 0.5, complexity: 0.65, repeatability: 0.55,
  },
  // DESIGN
  {
    id: "ui-ux", name: "UI/UX Design", category: "Design",
    automationWeight: 0.45, humanDependency: 0.7, complexity: 0.65, repeatability: 0.3,
    children: [
      { id: "user-research", name: "User Research", category: "Design", automationWeight: 0.3, humanDependency: 0.85, complexity: 0.7, repeatability: 0.2 },
      { id: "prototyping", name: "Prototyping", category: "Design", automationWeight: 0.55, humanDependency: 0.5, complexity: 0.5, repeatability: 0.45 },
      { id: "design-systems", name: "Design Systems", category: "Design", automationWeight: 0.4, humanDependency: 0.65, complexity: 0.7, repeatability: 0.35 },
    ],
  },
  {
    id: "graphic-design", name: "Graphic Design", category: "Design",
    automationWeight: 0.65, humanDependency: 0.5, complexity: 0.5, repeatability: 0.55,
  },
  {
    id: "motion-design", name: "Motion Design", category: "Design",
    automationWeight: 0.4, humanDependency: 0.7, complexity: 0.7, repeatability: 0.3,
  },
  {
    id: "3d-modeling", name: "3D Modeling", category: "Design",
    automationWeight: 0.35, humanDependency: 0.7, complexity: 0.75, repeatability: 0.3,
  },
  // DEVOPS
  {
    id: "devops", name: "DevOps / CI/CD", category: "DevOps",
    automationWeight: 0.6, humanDependency: 0.45, complexity: 0.6, repeatability: 0.65,
    children: [
      { id: "docker", name: "Docker", category: "DevOps", automationWeight: 0.55, humanDependency: 0.45, complexity: 0.55, repeatability: 0.6 },
      { id: "kubernetes", name: "Kubernetes", category: "DevOps", automationWeight: 0.45, humanDependency: 0.6, complexity: 0.75, repeatability: 0.45 },
    ],
  },
  {
    id: "cloud", name: "Cloud (AWS/GCP/Azure)", category: "DevOps",
    automationWeight: 0.5, humanDependency: 0.55, complexity: 0.7, repeatability: 0.45,
  },
  {
    id: "cybersecurity", name: "Cybersecurity", category: "DevOps",
    automationWeight: 0.35, humanDependency: 0.75, complexity: 0.8, repeatability: 0.3,
  },
  // MANAGEMENT
  {
    id: "project-management", name: "Project Management", category: "Management",
    automationWeight: 0.4, humanDependency: 0.75, complexity: 0.6, repeatability: 0.35,
  },
  {
    id: "product-management", name: "Product Management", category: "Management",
    automationWeight: 0.3, humanDependency: 0.85, complexity: 0.75, repeatability: 0.2,
  },
  {
    id: "scrum-agile", name: "Scrum / Agile", category: "Management",
    automationWeight: 0.45, humanDependency: 0.65, complexity: 0.5, repeatability: 0.5,
  },
  {
    id: "team-leadership", name: "Team Leadership", category: "Management",
    automationWeight: 0.15, humanDependency: 0.9, complexity: 0.8, repeatability: 0.15,
  },
  // CONTENT
  {
    id: "content-writing", name: "Content Writing", category: "Content",
    automationWeight: 0.75, humanDependency: 0.35, complexity: 0.4, repeatability: 0.7,
  },
  {
    id: "copywriting", name: "Copywriting", category: "Content",
    automationWeight: 0.7, humanDependency: 0.4, complexity: 0.45, repeatability: 0.65,
  },
  {
    id: "seo", name: "SEO", category: "Content",
    automationWeight: 0.7, humanDependency: 0.35, complexity: 0.45, repeatability: 0.7,
  },
  {
    id: "social-media", name: "Social Media Marketing", category: "Content",
    automationWeight: 0.65, humanDependency: 0.45, complexity: 0.4, repeatability: 0.6,
  },
  {
    id: "video-editing", name: "Video Editing", category: "Content",
    automationWeight: 0.55, humanDependency: 0.55, complexity: 0.55, repeatability: 0.5,
  },
  {
    id: "technical-writing", name: "Technical Writing", category: "Content",
    automationWeight: 0.65, humanDependency: 0.45, complexity: 0.5, repeatability: 0.6,
  },
  // MOBILE
  {
    id: "react-native", name: "React Native", category: "Mobile",
    automationWeight: 0.5, humanDependency: 0.55, complexity: 0.6, repeatability: 0.45,
  },
  {
    id: "flutter", name: "Flutter", category: "Mobile",
    automationWeight: 0.5, humanDependency: 0.55, complexity: 0.6, repeatability: 0.45,
  },
  {
    id: "ios-swift", name: "iOS / Swift", category: "Mobile",
    automationWeight: 0.4, humanDependency: 0.6, complexity: 0.65, repeatability: 0.4,
  },
  {
    id: "android-kotlin", name: "Android / Kotlin", category: "Mobile",
    automationWeight: 0.45, humanDependency: 0.55, complexity: 0.6, repeatability: 0.45,
  },
  // ENGINEERING
  {
    id: "testing-qa", name: "Testing / QA", category: "Engineering",
    automationWeight: 0.7, humanDependency: 0.35, complexity: 0.45, repeatability: 0.75,
    children: [
      { id: "manual-testing", name: "Manual Testing", category: "Engineering", automationWeight: 0.8, humanDependency: 0.25, complexity: 0.3, repeatability: 0.85 },
      { id: "automation-testing", name: "Test Automation", category: "Engineering", automationWeight: 0.55, humanDependency: 0.5, complexity: 0.6, repeatability: 0.55 },
    ],
  },
  {
    id: "system-design", name: "System Design / Architecture", category: "Engineering",
    automationWeight: 0.2, humanDependency: 0.85, complexity: 0.9, repeatability: 0.15,
  },
  {
    id: "blockchain", name: "Blockchain / Web3", category: "Engineering",
    automationWeight: 0.3, humanDependency: 0.7, complexity: 0.8, repeatability: 0.25,
  },
  {
    id: "game-dev", name: "Game Development", category: "Engineering",
    automationWeight: 0.3, humanDependency: 0.75, complexity: 0.8, repeatability: 0.25,
  },
  {
    id: "embedded-systems", name: "Embedded Systems / IoT", category: "Engineering",
    automationWeight: 0.25, humanDependency: 0.8, complexity: 0.85, repeatability: 0.2,
  },
  // BUSINESS

  {
    id: "sales", name: "Sales / Business Development", category: "Business",
    automationWeight: 0.35, humanDependency: 0.8, complexity: 0.6, repeatability: 0.3,
  },
  {
    id: "consulting", name: "Consulting / Strategy", category: "Business",
    automationWeight: 0.25, humanDependency: 0.85, complexity: 0.8, repeatability: 0.2,
  },
    {
    id: "customer-support", name: "Customer Support", category: "Business",
    automationWeight: 0.75, humanDependency: 0.35, complexity: 0.3, repeatability: 0.8,
  },
  // ROBOTICS & HARDWARE
  {
    id: "robotics", name: "Robotics", category: "Robotics & Hardware",
    automationWeight: 0.15, humanDependency: 0.85, complexity: 0.9, repeatability: 0.15,
    children: [
      { id: "ros", name: "ROS / ROS2", category: "Robotics & Hardware", automationWeight: 0.2, humanDependency: 0.8, complexity: 0.85, repeatability: 0.2 },
      { id: "robot-kinematics", name: "Robot Kinematics", category: "Robotics & Hardware", automationWeight: 0.15, humanDependency: 0.85, complexity: 0.9, repeatability: 0.15 },
      { id: "motion-planning", name: "Motion Planning", category: "Robotics & Hardware", automationWeight: 0.2, humanDependency: 0.8, complexity: 0.88, repeatability: 0.2 },
    ],
  },
  {
    id: "electronics", name: "Electronics", category: "Robotics & Hardware",
    automationWeight: 0.15, humanDependency: 0.85, complexity: 0.8, repeatability: 0.2,
    children: [
      { id: "pcb-design", name: "PCB Design", category: "Robotics & Hardware", automationWeight: 0.2, humanDependency: 0.8, complexity: 0.8, repeatability: 0.25 },
      { id: "circuit-design", name: "Circuit Design", category: "Robotics & Hardware", automationWeight: 0.15, humanDependency: 0.85, complexity: 0.85, repeatability: 0.2 },
      { id: "signal-processing", name: "Signal Processing", category: "Robotics & Hardware", automationWeight: 0.25, humanDependency: 0.75, complexity: 0.85, repeatability: 0.25 },
    ],
  },
  {
    id: "iot", name: "IoT Development", category: "Robotics & Hardware",
    automationWeight: 0.25, humanDependency: 0.75, complexity: 0.75, repeatability: 0.3,
    children: [
      { id: "mqtt-protocols", name: "MQTT / IoT Protocols", category: "Robotics & Hardware", automationWeight: 0.3, humanDependency: 0.65, complexity: 0.65, repeatability: 0.4 },
      { id: "sensor-fusion", name: "Sensor Fusion", category: "Robotics & Hardware", automationWeight: 0.2, humanDependency: 0.8, complexity: 0.85, repeatability: 0.2 },
    ],
  },
  {
    id: "arduino", name: "Arduino", category: "Robotics & Hardware",
    automationWeight: 0.35, humanDependency: 0.65, complexity: 0.5, repeatability: 0.45,
  },
  {
    id: "raspberry-pi", name: "Raspberry Pi", category: "Robotics & Hardware",
    automationWeight: 0.35, humanDependency: 0.65, complexity: 0.55, repeatability: 0.4,
  },
  {
    id: "plc", name: "PLC Programming", category: "Robotics & Hardware",
    automationWeight: 0.2, humanDependency: 0.8, complexity: 0.7, repeatability: 0.3,
  },
  {
    id: "fpga", name: "FPGA / Verilog", category: "Robotics & Hardware",
    automationWeight: 0.15, humanDependency: 0.85, complexity: 0.9, repeatability: 0.15,
  },
  {
    id: "drone-tech", name: "Drone Technology", category: "Robotics & Hardware",
    automationWeight: 0.2, humanDependency: 0.8, complexity: 0.8, repeatability: 0.2,
  },
  {
    id: "3d-printing", name: "3D Printing / CAD", category: "Robotics & Hardware",
    automationWeight: 0.3, humanDependency: 0.7, complexity: 0.65, repeatability: 0.35,
  },
  // ELECTRICAL ENGINEERING
  {
    id: "power-systems", name: "Power Systems", category: "Electrical",
    automationWeight: 0.15, humanDependency: 0.85, complexity: 0.85, repeatability: 0.2,
  },
  {
    id: "control-systems", name: "Control Systems", category: "Electrical",
    automationWeight: 0.2, humanDependency: 0.8, complexity: 0.85, repeatability: 0.2,
  },
  {
    id: "vlsi", name: "VLSI Design", category: "Electrical",
    automationWeight: 0.15, humanDependency: 0.85, complexity: 0.9, repeatability: 0.15,
  },
  {
    id: "telecom", name: "Telecommunications", category: "Electrical",
    automationWeight: 0.25, humanDependency: 0.75, complexity: 0.8, repeatability: 0.25,
  },
];

export function getAllSkills(): Skill[] {
  const all: Skill[] = [];
  for (const skill of skillsDatabase) {
    all.push(skill);
    if (skill.children) {
      all.push(...skill.children);
    }
  }
  return all;
}

export function findSkillById(id: string): Skill | undefined {
  for (const skill of skillsDatabase) {
    if (skill.id === id) return skill;
    if (skill.children) {
      const child = skill.children.find((c) => c.id === id);
      if (child) return child;
    }
  }
  return undefined;
}

export function findSkillByName(name: string): Skill | undefined {
  const lower = name.toLowerCase();
  return getAllSkills().find((s) => s.name.toLowerCase() === lower);
}

export function getCategories(): string[] {
  return [...new Set(skillsDatabase.map((s) => s.category))];
}
