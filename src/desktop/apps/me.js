import cursor from '../../assets/logos/cursor.png';
import goldenLab from '../../assets/logos/goldenlab.png';
import ibm from '../../assets/logos/ibm.jpg';
import ischool from '../../assets/logos/ischool.jpg';
import allenSchool from '../../assets/logos/paulgallen.jpg';
import { LINKS } from '../../links';
import portrait from '../icons/portrait.webp';

export const ME = {
  name: 'Amelia Li',
  role: 'CS + Informatics, University of Washington',
  face: portrait,
  links: [
    ...['Email', 'LinkedIn', 'GitHub', 'X'].map((name) => LINKS.find((link) => link.label === name)),
    { label: 'Linktree', href: 'https://linktr.ee/amelialii' },
  ],
};

export const EXPERIENCE = [
  {
    id: 'allen-school',
    name: 'Paul G. Allen School',
    role: 'Teaching Assistant',
    dates: 'Sep 2026 to now',
    logo: allenSchool,
    logoColor: '#48348b',
    isInset: true,
    fields: [
      { label: 'what I do', value: 'Teach SQL and database systems' },
      {
        label: 'skills',
        value: 'SQL, Database Systems, Transactions & Query Optimization, Distributed Data Processing',
      },
    ],
  },
  {
    id: 'golden-lab',
    name: 'Golden Lab',
    role: 'Research Assistant',
    dates: 'Sep 2024 to now',
    logo: goldenLab,
    logoColor: '#fff',
    fields: [
      { label: 'where', value: 'Neurobiology and Biophysics, UW' },
      { label: 'what I do', value: 'Study mice 🐁' },
      { label: 'skills', value: 'Python, Behavioral Data Analysis, Machine Learning' },
    ],
  },
  {
    id: 'ibm',
    name: 'IBM',
    role: 'Software Developer Intern',
    dates: 'Jun to Sep 2026',
    logo: ibm,
    logoColor: '#fff',
    fields: [
      { label: 'worked on', value: 'watsonx.ai' },
      { label: 'skills', value: 'Test Automation, TypeScript, QA Engineering' },
    ],
  },
  {
    id: 'information-school',
    name: 'UW Information School',
    role: 'Teaching Assistant',
    dates: 'Mar 2025 to Jun 2026',
    logo: ischool,
    logoColor: '#4a1d92',
    fields: [
      { label: 'what I did', value: 'Taught SQL and databases' },
      { label: 'skills', value: 'SQL, Database Systems, Data Modeling, Teaching & Mentorship' },
    ],
  },
  {
    id: 'cursor',
    name: 'Cursor',
    role: 'Campus Lead, UW Seattle',
    dates: 'Aug 2025 to Jun 2026',
    logo: cursor,
    logoColor: '#14120b',
    fields: [
      { label: 'skills', value: 'Community Engagement, Project Management, Event Coordination' },
    ],
  },
];
