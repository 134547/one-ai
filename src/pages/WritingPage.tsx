import { ToolWorkspace, LANG, TONE, LENGTH, type Tool } from '../components/ToolRunner';

const FORMAT = { key: 'format', label: 'Format', type: 'select' as const, options: ['Paragraphs', 'Bullet points', 'Structured with headings', 'Table where useful'], def: 'Structured with headings' };

const w = (id: string, label: string, what: string, placeholder: string, extra = true): Tool => ({
  id, label,
  fields: [{ key: 'q', label: 'Topic / details', type: 'textarea', placeholder }, LANG, TONE, ...(extra ? [LENGTH, FORMAT] : [])],
  instructions: `You are an expert writer. ${what} Output only the finished piece in Markdown, no preamble.`,
  build: (v) => `Language: ${v.language}. Tone: ${v.tone}.${v.length ? ` Length: ${v.length}.` : ''}${v.format ? ` Format: ${v.format}.` : ''}\n\n${v.q}`,
});

const groups = [
  { name: 'Write', tools: [
    w('essay', 'Essay', 'Write a well-structured essay with introduction, body and conclusion.', 'e.g. The role of technology in education'),
    w('article', 'Article', 'Write an engaging article with a catchy headline and subheadings.', 'Topic and audience'),
    w('application', 'Application', 'Write a formal application (e.g. leave, job, school) with correct format.', 'e.g. Leave application for 3 days due to fever, to the Principal'),
    w('email', 'Email', 'Write a clear email with a subject line.', 'Who it\'s to and what it should say'),
    w('speech', 'Speech', 'Write a speech with a strong opening and memorable close.', 'Occasion, audience, duration'),
    w('story', 'Story', 'Write an original story with vivid characters and dialogue.', 'Genre, characters, plot idea'),
    w('report', 'Report', 'Write a formal report with title, summary, findings and recommendations.', 'Report subject and data'),
    w('bio', 'Professional bio', 'Write a professional bio in short (50 words) and long (150 words) versions.', 'Your role, experience, achievements'),
    w('creative', 'Creative writing', 'Write creatively — poem, script, lyrics, or whatever is asked.', 'e.g. A poem about the monsoon'),
  ] },
  { name: 'Improve', tools: [
    w('grammar', 'Grammar checker', 'Correct grammar, spelling and punctuation. Show the corrected text, then a table of changes with reasons.', 'Paste your text', false),
    w('summarize', 'Summarizer', 'Summarize the text: TL;DR line, key points, and conclusion.', 'Paste text to summarize'),
    w('translate', 'Translator', 'Translate the text accurately into the selected language, preserving meaning and tone. Add notes for idioms.', 'Paste text to translate', false),
    w('paraphrase', 'Paraphraser', 'Paraphrase the text in 3 different versions, keeping the meaning.', 'Paste text', false),
    w('notes', 'Notes generator', 'Turn the content into clear study notes with headings, bullets and key terms in bold.', 'Paste content or a topic'),
  ] },
];

export default function WritingPage() {
  return <ToolWorkspace groups={groups} />;
}
