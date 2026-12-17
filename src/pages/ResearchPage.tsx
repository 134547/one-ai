import { ToolWorkspace, LANG, type Tool } from '../components/ToolRunner';

const STYLE = { key: 'style', label: 'Citation style', type: 'select' as const, options: ['APA', 'MLA', 'Chicago'], def: 'APA' };

const groups: { name: string; tools: Tool[] }[] = [
  {
    name: 'Live web', tools: [
      { id: 'deep', label: 'Deep research', desc: 'Searches the live web, compares sources and writes a cited report.', search: 'research', instructions: 'Deep research request.',
        fields: [{ key: 'q', label: 'Research question', type: 'textarea', placeholder: 'e.g. What does current evidence say about AI tutors improving learning outcomes?' }, LANG, STYLE],
        build: (v) => `${v.q}\nWrite in ${v.language}. Format references in ${v.style} style.` },
      { id: 'fact', label: 'Fact check', desc: 'Checks a claim against live sources.', search: 'research', instructions: 'Fact-check the claim. Give a verdict (True / False / Misleading / Unverified), the evidence for and against, and sources.',
        fields: [{ key: 'q', label: 'Claim to check', type: 'textarea', placeholder: 'Paste a claim…' }, LANG], build: (v) => `Claim: ${v.q}\nWrite in ${v.language}.` },
      { id: 'compare', label: 'Source comparison', desc: 'Compares how sources cover a topic and flags conflicts.', search: 'research', instructions: 'Compare what different sources say. Include a comparison table and a "Conflicting claims" section.',
        fields: [{ key: 'q', label: 'Topic', type: 'textarea', placeholder: 'e.g. Health effects of intermittent fasting' }, LANG], build: (v) => `${v.q}\nWrite in ${v.language}.` },
      { id: 'search', label: 'Quick web search', search: 'search', instructions: '', fields: [{ key: 'q', label: 'Search query', placeholder: 'Ask anything current…' }], build: (v) => v.q },
    ],
  },
  {
    name: 'Academic writing', tools: [
      { id: 'lit', label: 'Literature review', search: 'research', instructions: 'Write a literature review using only real sources you find: themes, key studies, gaps, and references.',
        fields: [{ key: 'q', label: 'Topic', type: 'textarea', placeholder: 'Research area' }, STYLE], build: (v) => `${v.q}\nReferences in ${v.style}.` },
      { id: 'paper', label: 'Paper assistant', instructions: 'Help structure and draft academic research papers: abstract, introduction, methodology, discussion. Mark any place that needs a real citation as [citation needed] — never invent references.',
        fields: [{ key: 'q', label: 'What do you need?', type: 'textarea', placeholder: 'e.g. Outline and abstract for a paper on renewable energy in rural India' }, LANG], build: (v) => `${v.q}\nWrite in ${v.language}.` },
      { id: 'cite', label: 'Citation generator', instructions: 'Format the provided source details into the requested citation style, plus the in-text citation. Do not invent missing details — mark them as [missing].',
        fields: [{ key: 'q', label: 'Source details', type: 'textarea', placeholder: 'Author(s), title, year, publisher/journal, URL, DOI…' }, STYLE], build: (v) => `Style: ${v.style}\n${v.q}` },
      { id: 'summ', label: 'Research summary', instructions: 'Summarize the provided research text: objective, method, findings, limitations, and key takeaways.',
        fields: [{ key: 'q', label: 'Paste paper / abstract text', type: 'textarea' }, LANG], build: (v) => `${v.q}\nWrite in ${v.language}.` },
    ],
  },
];

export default function ResearchPage() {
  return <ToolWorkspace groups={groups} />;
}
