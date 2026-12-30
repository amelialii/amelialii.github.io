import cursor from '../../assets/logos/cursor.png';
import goldenLab from '../../assets/logos/goldenlab.png';
import ibm from '../../assets/logos/ibm.jpg';
import ischool from '../../assets/logos/ischool.jpg';
import allenSchool from '../../assets/logos/paulgallen.jpg';
import { LINKS } from '../../links';
import portrait from '../icons/portrait.webp';

function link(name) {
  const { href } = LINKS.find((item) => item.label === name);
  return { href, value: href.replace(/^mailto:|^https:\/\/(www\.)?|\/$/g, '') };
}

export const GROUPS = [
  {
    people: [
      {
        id: 'me',
        name: 'Amelia Li',
        role: 'CS + Informatics, University of Washington',
        note: 'My Card',
        face: portrait,
        faceColor: '#fff',
        card: 'linear-gradient(170deg, #7d64c6, #b0689f 58%, #d98379)',
        fields: [
          { label: 'email', ...link('Email') },
          { label: 'LinkedIn', ...link('LinkedIn') },
          { label: 'GitHub', ...link('GitHub') },
          { label: 'school', value: 'University of Washington, class of 2027' },
        ],
      },
    ],
  },
  {
    heading: 'Now',
    people: [
      {
        id: 'allen-school',
        name: 'Paul G. Allen School',
        role: 'Teaching Assistant',
        face: allenSchool,
        faceColor: '#48348b',
        isInset: true,
        card: 'linear-gradient(170deg, #5b47a6, #3c2c7a)',
        question: 'What does Amelia teach at the Allen School?',
        fields: [
          { label: 'dates', value: 'September 2026 to now' },
          { label: 'what I do', value: 'Teach SQL and database systems' },
          {
            label: 'highlights',
            value: 'Weekly sections for 30+ students on SQL, relational algebra, and transactions',
          },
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
        face: goldenLab,
        faceColor: '#fff',
        card: 'linear-gradient(170deg, #8d4a45, #5b2b30)',
        question: 'What does Amelia do at the Golden Lab?',
        fields: [
          { label: 'dates', value: 'September 2024 to now' },
          { label: 'where', value: 'Neurobiology and Biophysics, UW' },
          { label: 'what I do', value: 'Study mice 🐁' },
          {
            label: 'highlights',
            value: 'Annotated 100,000+ video frames for behavioral classification, and ran a Python pipeline that extracts '
              + 'heart rate, respiratory rate, and temperature',
          },
          { label: 'skills', value: 'Python, Behavioral Data Analysis, Machine Learning' },
        ],
      },
    ],
  },
  {
    heading: 'Earlier',
    people: [
      {
        id: 'ibm',
        name: 'IBM',
        role: 'Software Developer Intern',
        face: ibm,
        faceColor: '#fff',
        card: 'linear-gradient(170deg, #3f7cf5, #1a4fc4)',
        question: 'What did Amelia do at IBM?',
        fields: [
          { label: 'dates', value: 'June to September 2026' },
          { label: 'worked on', value: 'watsonx.ai' },
          {
            label: 'highlights',
            value: 'Migrated 11 end-to-end UI test suites from Java and Selenium to TypeScript and Playwright, built 12 '
              + 'reusable page objects, and merged 4 open-source pull requests to elyra-ai/canvas',
          },
          { label: 'skills', value: 'Test Automation, TypeScript, QA Engineering' },
        ],
      },
      {
        id: 'information-school',
        name: 'UW Information School',
        role: 'Teaching Assistant',
        face: ischool,
        faceColor: '#4a1d92',
        card: 'linear-gradient(170deg, #5a63df, #4a1f9c)',
        question: 'What did Amelia teach at the Information School?',
        fields: [
          { label: 'dates', value: 'March 2025 to June 2026' },
          { label: 'what I did', value: 'Taught SQL and databases' },
          {
            label: 'highlights',
            value: 'Weekly sections for 30+ students on SQL and relational database design, plus student projects in '
              + 'Azure SQL Database',
          },
          { label: 'skills', value: 'SQL, Database Systems, Data Modeling, Teaching & Mentorship' },
        ],
      },
      {
        id: 'cursor',
        name: 'Cursor',
        role: 'Campus Lead, UW Seattle',
        face: cursor,
        faceColor: '#14120b',
        card: 'linear-gradient(170deg, #4a4742, #211f1a)',
        fields: [
          { label: 'dates', value: 'August 2025 to June 2026' },
          { label: 'skills', value: 'Community Engagement, Project Management, Event Coordination' },
        ],
      },
    ],
  },
];
